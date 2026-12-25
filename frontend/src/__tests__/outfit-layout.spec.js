import { describe, it, expect } from 'vitest'
import {
  STAGE, SLOT_BOXES, autoLayoutForSlot, normalizeLayout, clampLayout,
  moveLayout, scaleLayout, resolveBoardItems,
} from '@/utils/outfit-layout'

describe('outfit-layout 布局纯函数', () => {
  it('autoLayoutForSlot：单件在基准中心；两件上装左右错开、缩放缩小且都在舞台内', () => {
    expect(autoLayoutForSlot('top', 0, 1)).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    const a = autoLayoutForSlot('top', 0, 2)
    const b = autoLayoutForSlot('top', 1, 2)
    expect(b.x).toBeGreaterThan(a.x)
    expect(a.scale).toBeCloseTo(1 / 1.3, 6)
    for (const l of [a, b]) {
      const box = SLOT_BOXES.top
      expect(l.x - (box.w * l.scale) / 2).toBeGreaterThanOrEqual(0)
      expect(l.x + (box.w * l.scale) / 2).toBeLessThanOrEqual(STAGE.W)
      expect(l.y - (box.h * l.scale) / 2).toBeGreaterThanOrEqual(0)
      expect(l.y + (box.h * l.scale) / 2).toBeLessThanOrEqual(STAGE.H)
    }
  })

  it('resolveBoardItems：渲染同部位全部项、显式 layout 优先、按绘制顺序给 z', () => {
    const board = {
      top: [{ id: 1, name: '内搭', image_url: 'a' }, { id: 2, name: '外套', image_url: 'b', layout: { x: 100, y: 100, scale: 1.5, flipH: true } }],
      bottom: [{ id: 3 }], shoes: [{ id: 4 }], accessory: [{ id: 5 }],
    }
    const items = resolveBoardItems(board)
    expect(items.map((it) => it.slot)).toEqual(['accessory', 'bottom', 'top', 'top', 'shoes'])
    expect(items.map((it) => it.z)).toEqual([1, 2, 3, 4, 5])
    expect(items.filter((it) => it.slot === 'top')).toHaveLength(2)
    expect(items.find((it) => it.id === 2).layout).toEqual({ x: 100, y: 100, scale: 1.5, flipH: true })
    expect(items.find((it) => it.id === 1).layout).toEqual(autoLayoutForSlot('top', 0, 2))
    expect(resolveBoardItems(null)).toEqual([])
  })

  it('normalizeLayout 拒绝非法/越界数据，clampLayout 夹取并补 flipH', () => {
    expect(normalizeLayout({ x: 375, y: 290, scale: 1, flipH: false })).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    expect(normalizeLayout({ x: 375, y: 290, scale: 1 })).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    expect(normalizeLayout({ x: '375', y: 290, scale: 1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 800, y: 290, scale: 1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 375, y: 290, scale: 0.1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 375, y: 290, scale: 1, flipH: 'yes' })).toBeNull()
    expect(normalizeLayout(null)).toBeNull()
    expect(clampLayout({ x: -50, y: 2000, scale: 9, flipH: 1 })).toEqual({ x: 0, y: 1000, scale: 3, flipH: true })
  })

  it('moveLayout / scaleLayout 夹在合法范围', () => {
    const base = { x: 375, y: 290, scale: 1, flipH: false }
    expect(moveLayout(base, -999, 999)).toEqual({ x: 0, y: 1000, scale: 1, flipH: false })
    expect(scaleLayout(base, 100).scale).toBe(3)
    expect(scaleLayout(base, 0.01).scale).toBe(0.2)
  })
})