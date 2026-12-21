// 搭配画布布局纯函数：虚拟舞台 750×1000 上的自动排版、layout 校验/夹取、拖动缩放与扁平化。
// 与 UI 解耦，便于单测与复用（画布渲染、合成图导出共用）。

export const STAGE = { W: 750, H: 1000 }

export const DRAW_ORDER = ['accessory', 'bottom', 'top', 'shoes']

export const SCALE_MIN = 0.2
export const SCALE_MAX = 3

export const SLOT_BOXES = {
  top: { w: 420, h: 420, cx: 375, cy: 290 },
  bottom: { w: 330, h: 480, cx: 375, cy: 650 },
  shoes: { w: 360, h: 180, cx: 375, cy: 900 },
  accessory: { w: 170, h: 170, cx: 625, cy: 150 },
}

function clampValue(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

// 同部位多件自动错开：整体按件数缩小，围绕基准中心横向排开
export function autoLayoutForSlot(slot, index, total) {
  const box = SLOT_BOXES[slot] || SLOT_BOXES.top
  const count = Math.max(1, Math.floor(Number(total) || 1))
  const i = Number.isFinite(Number(index)) ? Number(index) : 0
  const factor = 1 / (1 + 0.3 * (count - 1))
  const step = box.w * factor * 0.55
  const x = box.cx + (i - (count - 1) / 2) * step
  const y = box.cy
  return { x, y, scale: factor, flipH: false }
}

// 合法则返回仅含 { x, y, scale, flipH } 的规范化对象，非法返回 null
export function normalizeLayout(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const { x, y, scale, flipH } = raw
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > STAGE.W) return null
  if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > STAGE.H) return null
  if (typeof scale !== 'number' || !Number.isFinite(scale) || scale < SCALE_MIN || scale > SCALE_MAX) return null
  if (flipH !== undefined && typeof flipH !== 'boolean') return null
  return { x, y, scale, flipH: flipH === undefined ? false : flipH }
}

// 新对象：数值夹到合法范围，flipH 布尔化
export function clampLayout(layout) {
  const src = layout && typeof layout === 'object' ? layout : {}
  const x = clampValue(src.x, 0, STAGE.W, STAGE.W / 2)
  const y = clampValue(src.y, 0, STAGE.H, STAGE.H / 2)
  const scale = clampValue(src.scale, SCALE_MIN, SCALE_MAX, 1)
  return { x, y, scale, flipH: Boolean(src.flipH) }
}

export function moveLayout(layout, dx, dy) {
  return clampLayout({ ...layout, x: layout?.x + dx, y: layout?.y + dy })
}

export function scaleLayout(layout, factor) {
  return clampLayout({ ...layout, scale: layout?.scale * factor })
}

// 扁平化为绘制序列：按 DRAW_ORDER 遍历、同部位按数组顺序；显式合法 layout 优先，否则自动排版；z 从 1 递增
export function resolveBoardItems(board) {
  if (!board || typeof board !== 'object') return []
  const items = []
  let z = 0
  for (const slot of DRAW_ORDER) {
    const list = Array.isArray(board[slot]) ? board[slot] : []
    const total = list.length
    list.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return
      const layout = normalizeLayout(item.layout) || autoLayoutForSlot(slot, index, total)
      z += 1
      items.push({ ...item, slot, layout, z })
    })
  }
  return items
}