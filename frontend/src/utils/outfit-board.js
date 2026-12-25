// 搭配板纯逻辑：层栈操作与序列化。与 UI 解耦，便于单测。
import { normalizeLayout, clampLayout } from '@/utils/outfit-layout'

export const SLOTS = ['top', 'bottom', 'shoes', 'accessory']

export function emptyBoard() {
  return { top: [], bottom: [], shoes: [], accessory: [] }
}

// garment 加入某部位层栈；返回新 board
export function addToSlot(board, slot, garment) {
  if (!SLOTS.includes(slot)) return board
  if (board[slot].some((g) => g.id === garment.id)) return board
  return { ...board, [slot]: [...board[slot], garment] }
}

export function removeFromSlot(board, slot, garmentId) {
  return { ...board, [slot]: board[slot].filter((g) => g.id !== garmentId) }
}

// 层栈内移动：from → to 索引，越界则忽略
export function moveInSlot(board, slot, from, to) {
  const list = board[slot]
  if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) return board
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return { ...board, [slot]: next }
}

// 序列化为后端 items：sort_order = 数组索引（越大越靠外/上层），layout 非法存 null
export function serialize(board) {
  const items = []
  for (const slot of SLOTS) {
    board[slot].forEach((g, index) => {
      items.push({ garmentId: g.id, slot, sortOrder: index, layout: normalizeLayout(g.layout) })
    })
  }
  return items
}

// 后端详情 items → board（按 slot 分组，sort_order 升序即底层→外层）
export function deserialize(items) {
  const board = emptyBoard()
  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order)
  for (const it of sorted) {
    if (!SLOTS.includes(it.slot)) continue
    board[it.slot].push({
      id: it.garment_id,
      name: it.name,
      image_url: it.image_url,
      color: it.color,
      layer: it.layer,
      layout: normalizeLayout(it.layout),
    })
  }
  return board
}

// 不可变更新：设置指定 item 的 layout（clamp 到合法范围）；slot/item 不存在返回原 board
export function setItemLayout(board, slot, garmentId, layout) {
  if (!SLOTS.includes(slot)) return board
  const idx = board[slot].findIndex((g) => g.id === garmentId)
  if (idx === -1) return board
  const next = [...board[slot]]
  next[idx] = { ...next[idx], layout: clampLayout(layout) }
  return { ...board, [slot]: next }
}

function withoutLayout(item) {
  const next = { ...item }
  delete next.layout
  return next
}

// 不可变更新：移除指定 item 的 layout 属性（保留其他属性）；不存在返回原 board
export function clearItemLayout(board, slot, garmentId) {
  if (!SLOTS.includes(slot)) return board
  const idx = board[slot].findIndex((g) => g.id === garmentId)
  if (idx === -1) return board
  const next = [...board[slot]]
  next[idx] = withoutLayout(next[idx])
  return { ...board, [slot]: next }
}

// 不可变更新：移除所有 item 的 layout 属性
export function clearAllLayouts(board) {
  const next = {}
  for (const slot of SLOTS) {
    next[slot] = board[slot].map(withoutLayout)
  }
  return next
}

// garment.slot 合法时切换加入/移出（缺省为 top）；非法返回原 board
export function toggleGarmentInSlot(board, garment) {
  if (!garment) return board
  const slot = garment.slot || 'top'
  if (!SLOTS.includes(slot)) return board
  if (board[slot].some((g) => g.id === garment.id)) {
    return removeFromSlot(board, slot, garment.id)
  }
  return addToSlot(board, slot, garment)
}

export function countItems(board) {
  return SLOTS.reduce((n, slot) => n + board[slot].length, 0)
}
