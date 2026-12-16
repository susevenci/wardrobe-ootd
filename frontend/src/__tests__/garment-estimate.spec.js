import { describe, it, expect } from 'vitest'
import {
  cleanNameFromFile,
  guessSlotFromName,
  guessSeasonFromName,
  guessLayerFromName,
  classifyColor,
  removeBackgroundMask,
  guessSlotFromShape,
} from '@/utils/garment-estimate'

const solid = (r, g, b, n = 16) => {
  const data = new Uint8ClampedArray(n * 4)
  for (let i = 0; i < n; i++) {
    data[i * 4] = r
    data[i * 4 + 1] = g
    data[i * 4 + 2] = b
    data[i * 4 + 3] = 255
  }
  return data
}

// 构造 w×h 白底图片，在 (x0,y0) 放 size×size 的黑块
const whiteWithBlock = (w, h, x0, y0, size) => {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const inBlock = x >= x0 && x < x0 + size && y >= y0 && y < y0 + size
      const v = inBlock ? 20 : 250
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
  }
  return data
}

describe('garment-estimate 本地估算', () => {
  it('cleanNameFromFile 去掉扩展名并回退未命名衣物', () => {
    expect(cleanNameFromFile('灰色针织开衫.jpg')).toBe('灰色针织开衫')
    expect(cleanNameFromFile('  白色T恤.PNG ')).toBe('白色T恤')
    expect(cleanNameFromFile('')).toBe('未命名衣物')
    expect(cleanNameFromFile(undefined)).toBe('未命名衣物')
  })

  it('文件名关键词优先识别部位', () => {
    expect(guessSlotFromName('黑色皮鞋')).toMatchObject({ slot: 'shoes', confident: true })
    expect(guessSlotFromName('灰色西裤')).toMatchObject({ slot: 'bottom', confident: true })
    expect(guessSlotFromName('黑色包')).toMatchObject({ slot: 'accessory', confident: true })
    expect(guessSlotFromName('白色T恤')).toMatchObject({ slot: 'top', confident: true })
    expect(guessSlotFromName('1111')).toBeNull()
  })

  it('季节与层级按关键词推断', () => {
    expect(guessSeasonFromName('短袖T恤')).toBe('summer')
    expect(guessLayerFromName('短袖T恤', 'top')).toBe('base')
    expect(guessSeasonFromName('毛领外套')).toBe('winter')
    expect(guessLayerFromName('毛领外套', 'top')).toBe('outer')
    expect(guessSeasonFromName('牛仔裤')).toBe('all')
    expect(guessLayerFromName('牛仔裤', 'bottom')).toBe('na')
  })

  it('classifyColor 按 HSV 分桶到现有颜色常量', () => {
    expect(classifyColor(solid(200, 40, 30))).toBe('red')
    expect(classifyColor(solid(60, 110, 190))).toBe('blue')
    expect(classifyColor(solid(101, 67, 33))).toBe('brown')
    expect(classifyColor(solid(216, 195, 165))).toBe('beige')
    expect(classifyColor(solid(217, 143, 160))).toBe('pink')
    expect(classifyColor(solid(111, 135, 101))).toBe('green')
    expect(classifyColor(solid(30, 28, 26))).toBe('black')
    expect(classifyColor(solid(244, 242, 238))).toBe('white')
    expect(classifyColor(solid(150, 146, 140))).toBe('gray')
    expect(classifyColor(solid(0, 0, 0, 0))).toBe('other')
  })

  it('classifyColor 只看前景像素（忽略背景遮罩）', () => {
    // 左半红、右半蓝，遮罩把蓝色标成背景（1=背景）→ 结论应为红
    const w = 8, h = 4
    const data = new Uint8ClampedArray(w * h * 4)
    const mask = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const px = x < w / 2 ? [200, 40, 30] : [60, 110, 190]
        data[i] = px[0]; data[i + 1] = px[1]; data[i + 2] = px[2]; data[i + 3] = 255
        if (x >= w / 2) mask[y * w + x] = 1
      }
    }
    expect(classifyColor(data, mask)).toBe('red')
  })

  it('removeBackgroundMask 识别白底并返回前景/背景标记', () => {
    const w = 20, h = 20
    const data = whiteWithBlock(w, h, 5, 5, 10)
    const mask = removeBackgroundMask(w, h, data)
    expect(mask).not.toBeNull()
    expect(mask[0]).toBe(1) // 左上角是背景
    expect(mask[10 * w + 10]).toBe(0) // 中心黑块是前景
  })

  it('四角颜色差异大的复杂背景判为不可靠', () => {
    const w = 10, h = 10
    const data = whiteWithBlock(w, h, 4, 4, 2)
    const setCorner = (x, y, c) => {
      const i = (y * w + x) * 4
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]
    }
    setCorner(0, 0, [255, 0, 0])
    setCorner(w - 1, 0, [0, 255, 0])
    setCorner(0, h - 1, [0, 0, 255])
    setCorner(w - 1, h - 1, [255, 255, 0])
    expect(removeBackgroundMask(w, h, data)).toBeNull()
  })

  it('宽高比明显偏宽时倾向鞋履但不标记 confident', () => {
    expect(guessSlotFromShape(1.6)).toEqual({ slot: 'shoes', confident: false })
    expect(guessSlotFromShape(0.8)).toBeNull()
  })
})