import { describe, it, expect } from 'vitest'
import {
  layerMeta, buildDeck, outermost, buildAllCards, clampIndex, stepActive,
} from '@/utils/outfit-deck'

const g = (id, extra = {}) => ({ id, name: `衣服${id}`, image_url: `/x/${id}.png`, ...extra })

describe('搭配卡组纯逻辑', () => {
  it('层级命名：上装/下装按位置区分单层、内搭、中间层、外套', () => {
    expect(layerMeta(0, 1, 'top')).toMatchObject({ step: 1, role: 'single', roleLabel: '单层', text: '第 1 层 · 单层' })
    expect(layerMeta(0, 2, 'top')).toMatchObject({ step: 1, role: 'base', text: '第 1 层 · 内搭' })
    expect(layerMeta(1, 2, 'top')).toMatchObject({ step: 2, role: 'outer', text: '第 2 层 · 外套' })
    expect(layerMeta(0, 3, 'bottom')).toMatchObject({ step: 1, role: 'base', text: '第 1 层 · 内搭' })
    expect(layerMeta(1, 3, 'bottom')).toMatchObject({ step: 2, role: 'middle', text: '第 2 层 · 中间层' })
    expect(layerMeta(2, 3, 'bottom')).toMatchObject({ step: 3, role: 'outer', text: '第 3 层 · 外套' })
  })

  it('层级命名：鞋履/配饰只写第 k 层，不套用内搭/外套', () => {
    expect(layerMeta(0, 3, 'shoes')).toMatchObject({ step: 1, role: '', roleLabel: '', text: '第 1 层' })
    expect(layerMeta(1, 2, 'accessory')).toMatchObject({ step: 2, role: '', text: '第 2 层' })
  })

  it('buildDeck 按由内到外的顺序整理，并附带层级文本', () => {
    const board = { top: [g(1), g(2), g(3)], bottom: [], shoes: [], accessory: [] }
    const deck = buildDeck(board, 'top')
    expect(deck.map((c) => c.id)).toEqual([1, 2, 3])
    expect(deck.map((c) => c.layerText)).toEqual(['第 1 层 · 内搭', '第 2 层 · 中间层', '第 3 层 · 外套'])
    expect(deck[0]).toMatchObject({ index: 0, total: 3 })
  })

  it('outermost 返回最外层，空部位返回 null', () => {
    const board = { top: [g(1), g(2)], bottom: [], shoes: [], accessory: [] }
    expect(outermost(board, 'top').id).toBe(2)
    expect(outermost(board, 'bottom')).toBeNull()
  })

  it('buildAllCards 按 上装→下装→鞋履→配饰 且各部位内→外展开', () => {
    const board = {
      top: [g(1), g(2)],
      bottom: [g(3)],
      shoes: [g(4)],
      accessory: [g(5), g(6), g(7)],
    }
    const cards = buildAllCards(board)
    expect(cards.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(cards.map((c) => c.badge)).toEqual([
      '上装 · 内搭', '上装 · 外套', '下装 · 单层', '鞋履 · 第 1 层',
      '配饰 · 第 1 层', '配饰 · 第 2 层', '配饰 · 第 3 层',
    ])
    expect(new Set(cards.map((c) => c.key)).size).toBe(7)
  })

  it('buildAllCards 对空搭配返回空数组', () => {
    expect(buildAllCards({ top: [], bottom: [], shoes: [], accessory: [] })).toEqual([])
  })

  it('clampIndex 与 stepActive 处理边界与空列表', () => {
    expect(clampIndex(5, 3)).toBe(2)
    expect(clampIndex(-2, 3)).toBe(0)
    expect(clampIndex(0, 0)).toBe(-1)
    expect(stepActive(2, 1, 3)).toBe(2)
    expect(stepActive(2, -1, 3)).toBe(1)
    expect(stepActive(0, -1, 3)).toBe(0)
    expect(stepActive(0, 1, 0)).toBe(-1)
  })
})