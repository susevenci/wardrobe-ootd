import { describe, it, expect } from 'vitest'
import { boardFromItems, computeLookLayout, removeBackgroundMask, hasTransparentCorners, resolveDrawRect } from '@/utils/outfit-compose'
import { resolveBoardItems } from '@/utils/outfit-layout'

describe('outfit-compose 合成图工具', () => {
  it('boardFromItems 按部位分组并按 sort_order 升序排列', () => {
    const items = [
      { id: 1, name: '外套', slot: 'top', sort_order: 1, image_url: '/uploads/1.jpg' },
      { id: 2, name: '打底衫', slot: 'top', sort_order: 0, image_url: '/uploads/2.jpg' },
      { id: 3, name: '西裤', slot: 'bottom', image_url: '/uploads/3.jpg' },
      { id: 4, name: '短裤', slot: 'bottom', image_url: '/uploads/4.jpg' },
      { id: 5, name: '帽子', slot: 'hat', sort_order: 0, image_url: '/uploads/5.jpg' },
    ]
    const board = boardFromItems(items)
    expect(board.top.map((g) => g.name)).toEqual(['打底衫', '外套'])
    expect(board.bottom.map((g) => g.name)).toEqual(['西裤', '短裤'])
    expect(board.shoes).toEqual([])
    expect(board.accessory).toEqual([])
    expect(boardFromItems()).toEqual({ top: [], bottom: [], shoes: [], accessory: [] })
  })

  it('computeLookLayout 上装下摆压住下装腰部、鞋在下装下方', () => {
    const sizes = {
      accessory: { w: 200, h: 200 },
      bottom: { w: 400, h: 600 },
      top: { w: 500, h: 500 },
      shoes: { w: 400, h: 250 },
    }
    const layout = computeLookLayout(sizes, 750, 1000)
    expect(layout.top.y + layout.top.h).toBeGreaterThan(layout.bottom.y)
    expect(layout.shoes.y).toBeGreaterThanOrEqual(layout.bottom.y + layout.bottom.h * 0.6)
    expect(layout.accessory.x).toBeGreaterThan(750 / 2)
    expect(layout.accessory.y).toBeLessThan(1000 / 2)
  })

  it('computeLookLayout 所有矩形不越出画布且缺部位时不报错', () => {
    const W = 750
    const H = 1000
    const layout = computeLookLayout({ top: { w: 500, h: 500 } }, W, H)
    expect(Object.keys(layout)).toEqual(['top'])
    const r = layout.top
    expect(r.x).toBeGreaterThanOrEqual(0)
    expect(r.y).toBeGreaterThanOrEqual(0)
    expect(r.x + r.w).toBeLessThanOrEqual(W)
    expect(r.y + r.h).toBeLessThanOrEqual(H)
    expect(Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.w) && Number.isInteger(r.h)).toBe(true)
  })

  it('removeBackgroundMask 在白底上找出前景包围盒', () => {
    const W = 40
    const H = 40
    const rgba = new Uint8ClampedArray(W * H * 4).fill(255)
    for (let y = 10; y < 30; y++) {
      for (let x = 10; x < 30; x++) {
        const i = (y * W + x) * 4
        rgba[i] = 0
        rgba[i + 1] = 0
        rgba[i + 2] = 0
      }
    }
    const res = removeBackgroundMask(W, H, rgba)
    expect(res.ok).toBe(true)
    expect(res.bbox.x).toBeLessThanOrEqual(10)
    expect(res.bbox.y).toBeLessThanOrEqual(10)
    expect(res.bbox.x + res.bbox.w).toBeGreaterThanOrEqual(30)
    expect(res.bbox.y + res.bbox.h).toBeGreaterThanOrEqual(30)
    expect(res.bbox.w).toBeLessThan(W)
    expect(res.bbox.h).toBeLessThan(H)
    expect(res.mask).toBeInstanceOf(Uint8Array)
    expect(res.mask[0]).toBe(1)
    expect(res.mask[(20 * W + 20)]).toBe(0)
  })

  it('removeBackgroundMask 背景占比过高（整张纯白）判为不可靠', () => {
    const W = 40
    const H = 40
    const rgba = new Uint8ClampedArray(W * H * 4).fill(255)
    const res = removeBackgroundMask(W, H, rgba)
    expect(res.ok).toBe(false)
  })

  it('boardFromItems 保留 layout（含 null）并按部位分组', () => {
    const board = boardFromItems([
      { id: 1, slot: 'top', sort_order: 0, image_url: 'a', layout: { x: 300, y: 290, scale: 0.8, flipH: true } },
      { id: 2, slot: 'top', sort_order: 1, image_url: 'b' },
    ])
    expect(board.top[0].layout).toEqual({ x: 300, y: 290, scale: 0.8, flipH: true })
    expect(board.top[1].layout ?? null).toBeNull()
  })

  it('resolveDrawRect：两件上装画出不同中心且盒子在画布内', () => {
    const items = resolveBoardItems({ top: [{ id: 1 }, { id: 2 }], bottom: [], shoes: [], accessory: [] })
    const r1 = resolveDrawRect(items[0], 750, 1000)
    const r2 = resolveDrawRect(items[1], 750, 1000)
    expect(r2.cx).toBeGreaterThan(r1.cx)
    for (const r of [r1, r2]) {
      expect(r.cx - r.w / 2).toBeGreaterThanOrEqual(0)
      expect(r.cx + r.w / 2).toBeLessThanOrEqual(750)
      expect(r.cy - r.h / 2).toBeGreaterThanOrEqual(0)
      expect(r.cy + r.h / 2).toBeLessThanOrEqual(1000)
    }
  })

  it('hasTransparentCorners 在没有 document 时安全返回 false', () => {
    expect(hasTransparentCorners({ naturalWidth: 100, naturalHeight: 100 })).toBe(false)
  })
})