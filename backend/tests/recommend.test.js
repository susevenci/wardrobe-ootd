import { describe, it, expect } from 'vitest'
import { recommend, LAYER_WEIGHT } from '../src/services/recommend.service.js'

const g = (id, slot, color, season, occasion, layer) => ({
  id, slot, color, season, occasion, layer, name: `衣服${id}`, image_url: `/x/${id}.png`,
})

const wardrobe = [
  g(1, 'top', 'white', 'winter', 'work', 'base'),     // 内搭
  g(2, 'top', 'gray', 'winter', 'work', 'regular'),   // 中层
  g(3, 'top', 'black', 'winter', 'work', 'outer'),    // 外套
  g(4, 'bottom', 'black', 'all', 'all', 'regular'),
  g(5, 'bottom', 'white', 'winter', 'work', 'base'),  // 长袜
  g(6, 'shoes', 'black', 'all', 'work', 'na'),
  g(7, 'accessory', 'blue', 'all', 'all', 'na'),
  g(8, 'top', 'red', 'summer', 'casual', 'regular'),  // 应被过滤
]

describe('推荐规则引擎', () => {
  it('layer 权重：base < regular < outer', () => {
    expect(LAYER_WEIGHT.base).toBeLessThan(LAYER_WEIGHT.regular)
    expect(LAYER_WEIGHT.regular).toBeLessThan(LAYER_WEIGHT.outer)
  })

  it('按季节与场合过滤：排除不匹配的衣服', () => {
    const outfits = recommend(wardrobe, { season: 'winter', occasion: 'work', count: 1 })
    const ids = outfits[0].items.map((i) => i.garment_id)
    expect(ids).not.toContain(8) // summer/casual 被过滤
    expect(ids).toContain(1)
    expect(ids).toContain(3)
  })

  it('冬季上装叠 2-3 层，含 outer 在最外', () => {
    const outfits = recommend(wardrobe, { season: 'winter', occasion: 'work', count: 1 })
    const tops = outfits[0].items.filter((i) => i.slot === 'top')
    expect(tops.length).toBeGreaterThanOrEqual(2)
    expect(tops.length).toBeLessThanOrEqual(3)
    const lastTop = tops[tops.length - 1]
    expect(lastTop.layer).toBe('outer') // 最外层是外套
  })

  it('下装可叠穿（长袜+裙/裤）', () => {
    const outfits = recommend(wardrobe, { season: 'winter', occasion: 'work', count: 1 })
    const bottoms = outfits[0].items.filter((i) => i.slot === 'bottom')
    expect(bottoms.length).toBeGreaterThanOrEqual(1)
    expect(bottoms.length).toBeLessThanOrEqual(2)
  })

  it('sort_order 递增，且层级与顺序一致', () => {
    const outfits = recommend(wardrobe, { season: 'winter', occasion: 'work', count: 1 })
    for (const slot of ['top', 'bottom', 'shoes', 'accessory']) {
      const items = outfits[0].items.filter((i) => i.slot === slot)
      items.forEach((it, idx) => expect(it.sort_order).toBe(idx))
    }
  })

  it('颜色协调：非中性主色不超过 3 种', () => {
    const colorful = [
      g(1, 'top', 'red', 'all', 'all', 'regular'),
      g(2, 'bottom', 'green', 'all', 'all', 'regular'),
      g(3, 'shoes', 'pink', 'all', 'all', 'na'),
      g(4, 'accessory', 'blue', 'all', 'all', 'na'),
      g(5, 'accessory', 'brown', 'all', 'all', 'na'),
    ]
    const outfits = recommend(colorful, { season: 'summer', occasion: 'casual', count: 3 })
    for (const o of outfits) {
      const nonNeutral = new Set(o.items.filter((i) => !NEUTRALS.has(i.color)).map((i) => i.color))
      expect(nonNeutral.size).toBeLessThanOrEqual(3)
    }
  })

  it('筛选项为 all 表示不限：匹配所有场合/季节的衣物', () => {
    const onlyWork = [g(1, 'top', 'white', 'winter', 'work', 'regular')]
    const outfits = recommend(onlyWork, { season: 'all', occasion: 'all', count: 1 })
    expect(outfits.length).toBe(1)
    expect(outfits[0].items.some((i) => i.garment_id === 1)).toBe(true)
  })

  it('返回数量不超过 count，且结果去重', () => {
    const outfits = recommend(wardrobe, { season: 'winter', occasion: 'work', count: 3 })
    expect(outfits.length).toBeLessThanOrEqual(3)
    const keys = outfits.map((o) => o.items.map((i) => i.garment_id).join('-'))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('候选不足时优雅降级，不抛错', () => {
    const sparse = [g(1, 'top', 'white', 'winter', 'work', 'regular')]
    const outfits = recommend(sparse, { season: 'winter', occasion: 'work', count: 3 })
    expect(outfits.length).toBeGreaterThanOrEqual(1)
    expect(outfits[0].items.length).toBe(1)
  })
})

// 与实现共享的中性色集合（用于断言）
const NEUTRALS = new Set(['white', 'black', 'gray', 'beige', 'blue'])
