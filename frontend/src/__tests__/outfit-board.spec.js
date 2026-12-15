import { describe, it, expect } from 'vitest'
import {
  emptyBoard, addToSlot, removeFromSlot, moveInSlot, serialize, deserialize, countItems,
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
      { garmentId: 1, slot: 'top', sortOrder: 0 },
      { garmentId: 2, slot: 'top', sortOrder: 1 },
      { garmentId: 3, slot: 'bottom', sortOrder: 0 },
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
})
