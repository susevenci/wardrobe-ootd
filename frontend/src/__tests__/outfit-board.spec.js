import { describe, it, expect } from 'vitest'
import {
  emptyBoard, addToSlot, removeFromSlot, moveInSlot, serialize, deserialize, countItems,
  setItemLayout, clearItemLayout, clearAllLayouts, toggleGarmentInSlot,
} from '@/utils/outfit-board'

const g = (id) => ({ id, name: `衣服${id}`, image_url: `/x/${id}.png` })

describe('搭配板层栈逻辑', () => {
  it('加入与去重：同部位可叠穿多件，重复加入无效', () => {
    let board = emptyBoard()
    board = addToSlot(board, 'top', g(1))
    board = addToSlot(board, 'top', g(2))
    board = addToSlot(board, 'top', g(1))
    expect(board.top.map((x) => x.id)).toEqual([1, 2])
    expect(countItems(board)).toBe(2)
  })

  it('移除指定衣服', () => {
    let board = emptyBoard()
    board = addToSlot(board, 'bottom', g(3))
    board = addToSlot(board, 'bottom', g(4))
    board = removeFromSlot(board, 'bottom', 3)
    expect(board.bottom.map((x) => x.id)).toEqual([4])
  })

  it('层栈内调序改变叠穿层级', () => {
    let board = emptyBoard()
    board = addToSlot(board, 'top', g(1))
    board = addToSlot(board, 'top', g(2))
    board = addToSlot(board, 'top', g(3))
    board = moveInSlot(board, 'top', 0, 2)
    expect(board.top.map((x) => x.id)).toEqual([2, 3, 1])
  })

  it('非法槽位与越界移动被忽略', () => {
    let board = emptyBoard()
    expect(addToSlot(board, 'invalid', g(1))).toBe(board)
    board = addToSlot(board, 'top', g(1))
    expect(moveInSlot(board, 'top', 0, 5)).toBe(board)
  })

  it('序列化记录 sortOrder=层栈索引', () => {
    let board = emptyBoard()
    board = addToSlot(board, 'top', g(1))
    board = addToSlot(board, 'top', g(2))
    board = addToSlot(board, 'bottom', g(3))
    expect(serialize(board)).toEqual([
      { garmentId: 1, slot: 'top', sortOrder: 0, layout: null },
      { garmentId: 2, slot: 'top', sortOrder: 1, layout: null },
      { garmentId: 3, slot: 'bottom', sortOrder: 0, layout: null },
    ])
  })

  it('反序列化按 sort_order 还原层栈', () => {
    const board = deserialize([
      { garment_id: 2, slot: 'top', sort_order: 1, name: '外', image_url: 'x', color: 'gray', layer: 'outer' },
      { garment_id: 1, slot: 'top', sort_order: 0, name: '内', image_url: 'y', color: 'white', layer: 'base' },
    ])
    expect(board.top.map((x) => x.id)).toEqual([1, 2])
    expect(board.top[1].name).toBe('外')
  })

  it('序列化保留合法 layout，非法 layout 存 null', () => {
    const b = addToSlot(addToSlot(emptyBoard(), 'top', { ...g(1), layout: { x: 300, y: 280, scale: 0.8, flipH: true } }), 'top', { ...g(2), layout: { x: 'bad' } })
    expect(serialize(b)).toEqual([
      { garmentId: 1, slot: 'top', sortOrder: 0, layout: { x: 300, y: 280, scale: 0.8, flipH: true } },
      { garmentId: 2, slot: 'top', sortOrder: 1, layout: null },
    ])
  })

  it('反序列化保留合法 layout，缺失/非法为 null', () => {
    const board = deserialize([
      { garment_id: 1, slot: 'top', sort_order: 0, name: '内', image_url: 'x', layout: { x: 300, y: 290, scale: 0.8, flipH: false } },
      { garment_id: 2, slot: 'top', sort_order: 1, name: '外', image_url: 'y', layout: { x: 999 } },
      { garment_id: 3, slot: 'top', sort_order: 2, name: '配', image_url: 'z' },
    ])
    expect(board.top[0].layout).toEqual({ x: 300, y: 290, scale: 0.8, flipH: false })
    expect(board.top[1].layout).toBeNull()
    expect(board.top[2].layout).toBeNull()
  })

  it('setItemLayout / clearItemLayout / clearAllLayouts 不可变更新', () => {
    let b = addToSlot(addToSlot(emptyBoard(), 'top', g(1)), 'top', g(2))
    const b2 = setItemLayout(b, 'top', 2, { x: 200, y: 200, scale: 1.5, flipH: true })
    expect(b.top[1].layout).toBeUndefined()
    expect(b2.top[1].layout).toEqual({ x: 200, y: 200, scale: 1.5, flipH: true })
    const b3 = clearItemLayout(b2, 'top', 2)
    expect(b3.top[1].layout).toBeUndefined()
    expect(b3.top[1].id).toBe(2)
    const b4 = clearAllLayouts(setItemLayout(b3, 'top', 1, { x: 100, y: 100, scale: 1, flipH: false }))
    expect(b4.top.every((it) => !('layout' in it) || it.layout === undefined)).toBe(true)
    expect(setItemLayout(b, 'invalid', 1, { x: 1 })).toBe(b)
    expect(setItemLayout(b, 'top', 999, { x: 1 })).toBe(b)
    expect(clearItemLayout(b, 'top', 999)).toBe(b)
  })

  it('toggleGarmentInSlot：未加入则加，已加入再点移出', () => {
    let b = emptyBoard()
    b = toggleGarmentInSlot(b, g(1))
    expect(b.top.map((x) => x.id)).toEqual([1])
    b = toggleGarmentInSlot(b, g(1))
    expect(b.top).toEqual([])
    expect(toggleGarmentInSlot(b, { ...g(1), slot: 'invalid' })).toBe(b)
  })
})
