// 搭配板“卡组”视图的纯逻辑：层级命名、卡组排序与整套展开序列。
// 不依赖 DOM，便于单测；数据结构沿用 outfit-board 的 board（数组内 0 为最内层，末尾为最外层）。

import { SLOTS } from '@/constants'

// 只有上装/下装使用“内搭 / 中间层 / 外套”的角色叫法；鞋履、配饰只写“第 k 层”
const ROLE_SLOTS = new Set(['top', 'bottom'])

export function layerMeta(index, total, slot) {
  const step = index + 1
  let role = ''
  let roleLabel = ''

  if (ROLE_SLOTS.has(slot)) {
    if (total === 1) {
      role = 'single'
      roleLabel = '单层'
    } else if (index === 0) {
      role = 'base'
      roleLabel = '内搭'
    } else if (index === total - 1) {
      role = 'outer'
      roleLabel = '外套'
    } else {
      role = 'middle'
      roleLabel = '中间层'
    }
  }

  const text = roleLabel ? `第 ${step} 层 · ${roleLabel}` : `第 ${step} 层`
  return { step, role, roleLabel, text }
}

// 某部位的卡片视图模型，按由内到外的顺序（内搭在最前、外套在最后）
export function buildDeck(board, slot) {
  const list = board?.[slot] || []
  const total = list.length
  return list.map((garment, index) => {
    const meta = layerMeta(index, total, slot)
    return {
      ...garment,
      index,
      total,
      roleLabel: meta.roleLabel,
      layerText: meta.text,
    }
  })
}

export function outermost(board, slot) {
  const list = board?.[slot] || []
  return list.length ? list[list.length - 1] : null
}

// 整套搭配的全部卡片：上装→下装→鞋履→配饰，每个部位内由内到外
export function buildAllCards(board) {
  const cards = []
  for (const slotInfo of SLOTS) {
    const list = board?.[slotInfo.value] || []
    const total = list.length
    list.forEach((garment, index) => {
      const meta = layerMeta(index, total, slotInfo.value)
      const badge = ROLE_SLOTS.has(slotInfo.value)
        ? `${slotInfo.label} · ${meta.roleLabel}`
        : `${slotInfo.label} · 第 ${meta.step} 层`
      cards.push({
        ...garment,
        key: `${slotInfo.value}-${garment.id}`,
        slot: slotInfo.value,
        slotLabel: slotInfo.label,
        roleLabel: meta.roleLabel,
        layerText: meta.text,
        badge,
      })
    })
  }
  return cards
}

export function clampIndex(index, total) {
  if (total <= 0) return -1
  const n = Number.isFinite(index) ? index : 0
  return Math.min(Math.max(n, 0), total - 1)
}

export function stepActive(active, delta, total) {
  if (total <= 0) return -1
  return clampIndex(active + delta, total)
}