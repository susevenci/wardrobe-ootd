// 图片清理纯函数：自动去底、主体保留、手动遮罩、透明合成与导出策略。
// 所有函数都不修改传入的 mask / rgba，返回新值或新 TypedArray。

export const PNG_MAX_BYTES = 5 * 1024 * 1024
// R5 裁定：导出边长上限以 1600 为准（设计文档 §3 的 1200 是笔误）。
export const EXPORT_MAX_SIDE = 1600
export const EXPORT_FALLBACK_SIDE = 1000

const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const toDimension = (value) => {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * 四边泛洪去底并返回前景包围盒。
 * 返回 { ok, mask, bbox }；mask[i]=1 表示背景像素；不可靠时 ok=false。
 */
export function removeBackgroundMask(width, height, rgba, tolerance = 28, refTolerance = 60) {
  const fail = { ok: false, mask: null, bbox: null }
  const total = width * height
  if (!width || !height || !rgba || rgba.length < total * 4) return fail

  const cornerIdx = [0, width - 1, (height - 1) * width, (height - 1) * width + width - 1]
  const corners = cornerIdx.map((i) => [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]])
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (colorDist(corners[i], corners[j]) > 40) return fail
    }
  }
  const ref = [0, 1, 2].map((c) =>
    Math.round((corners[0][c] + corners[1][c] + corners[2][c] + corners[3][c]) / 4),
  )

  const mask = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  const px = (idx) => [rgba[idx * 4], rgba[idx * 4 + 1], rgba[idx * 4 + 2]]

  const tryPush = (idx) => {
    if (mask[idx]) return
    if (rgba[idx * 4 + 3] !== undefined && rgba[idx * 4 + 3] < 16) {
      mask[idx] = 1
      queue[tail++] = idx
      return
    }
    if (colorDist(px(idx), ref) > refTolerance) return
    mask[idx] = 1
    queue[tail++] = idx
  }

  for (let x = 0; x < width; x++) {
    tryPush(x)
    tryPush((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    tryPush(y * width)
    tryPush(y * width + width - 1)
  }

  while (head < tail) {
    const idx = queue[head++]
    const x = idx % width
    const y = Math.floor(idx / width)
    const cur = px(idx)
    const neighbors = []
    if (x > 0) neighbors.push(idx - 1)
    if (x < width - 1) neighbors.push(idx + 1)
    if (y > 0) neighbors.push(idx - width)
    if (y < height - 1) neighbors.push(idx + width)
    for (const n of neighbors) {
      if (mask[n]) continue
      if (rgba[n * 4 + 3] !== undefined && rgba[n * 4 + 3] < 16) {
        mask[n] = 1
        queue[tail++] = n
        continue
      }
      const p = px(n)
      if (colorDist(p, cur) <= tolerance && colorDist(p, ref) <= refTolerance) {
        mask[n] = 1
        queue[tail++] = n
      }
    }
  }

  const ratio = tail / total
  if (ratio < 0.04 || ratio > 0.9) return fail

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]) continue
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  if (maxX < minX || maxY < minY) return fail

  const x = Math.max(0, minX - 2)
  const y = Math.max(0, minY - 2)
  const x2 = Math.min(width - 1, maxX + 2)
  const y2 = Math.min(height - 1, maxY + 2)
  return { ok: true, mask, bbox: { x, y, w: x2 - x + 1, h: y2 - y + 1 } }
}

/**
 * 只保留与最大前景连通域面积相当的主体，零散前景块改记为背景。
 * 1=背景，0=前景；使用显式栈 + Int32Array 标记，避免大图递归爆栈。
 */
export function keepMainSubject(mask, width, height, { minRatio = 0.12 } = {}) {
  const W = toDimension(width)
  const H = toDimension(height)
  const total = W * H
  const out = new Uint8Array(total)
  out.fill(1)
  if (!total || !mask) return out

  const limit = Math.min(mask.length, total)
  for (let i = 0; i < limit; i++) out[i] = mask[i] === 0 ? 0 : 1

  const labels = new Int32Array(total).fill(-1)
  const stack = new Int32Array(total)
  const areas = []
  let label = 0

  for (let seed = 0; seed < total; seed++) {
    if (out[seed] !== 0 || labels[seed] !== -1) continue
    let top = 0
    stack[top++] = seed
    labels[seed] = label
    let area = 0

    while (top > 0) {
      const idx = stack[--top]
      area++
      const x = idx % W
      const y = Math.floor(idx / W)
      const neighbors = []
      if (x > 0) neighbors.push(idx - 1)
      if (x < W - 1) neighbors.push(idx + 1)
      if (y > 0) neighbors.push(idx - W)
      if (y < H - 1) neighbors.push(idx + W)
      for (const n of neighbors) {
        if (labels[n] !== -1 || out[n] !== 0) continue
        labels[n] = label
        stack[top++] = n
      }
    }
    areas.push(area)
    label++
  }

  if (!areas.length) return out
  let maxArea = 0
  for (const area of areas) if (area > maxArea) maxArea = area
  const threshold = maxArea * minRatio
  for (let i = 0; i < total; i++) {
    const id = labels[i]
    if (id >= 0 && areas[id] < threshold) out[i] = 1
  }
  return out
}

/**
 * 非背景像素（mask[i] !== 1）的包围盒；padding 可正可负并夹到画布内。
 */
export function foregroundBBox(mask, width, height, padding = 0) {
  const W = toDimension(width)
  const H = toDimension(height)
  if (!W || !H || !mask) return null

  let minX = W
  let minY = H
  let maxX = -1
  let maxY = -1
  const total = W * H
  for (let i = 0; i < total; i++) {
    if (i >= mask.length || mask[i] === 1) continue
    const x = i % W
    const y = Math.floor(i / W)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  if (maxX < minX || maxY < minY) return null

  const rawPadding = Number(padding)
  const p = Number.isFinite(rawPadding) ? Math.floor(rawPadding) : 0
  const x0 = Math.max(0, minX - p)
  const y0 = Math.max(0, minY - p)
  const x1 = Math.min(W - 1, maxX + p)
  const y1 = Math.min(H - 1, maxY + p)
  if (x1 < x0 || y1 < y0) return null
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

const finitePoint = (point) => {
  if (!point) return null
  const x = Number(point.x)
  const y = Number(point.y)
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

/** 扫描线（奇偶规则）填充多边形内部，支持凹多边形；0=保留，1=擦除由调用方决定 */
function fillPolygon(out, W, H, points, value) {
  let minY = H
  let maxY = -1
  for (const p of points) {
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  const y0 = Math.max(0, Math.floor(minY))
  const y1 = Math.min(H - 1, Math.ceil(maxY))
  for (let py = y0; py <= y1; py++) {
    const sy = py + 0.5
    const xs = []
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[j]
      const b = points[i]
      if ((a.y <= sy && b.y > sy) || (b.y <= sy && a.y > sy)) {
        const t = (sy - a.y) / (b.y - a.y)
        xs.push(a.x + t * (b.x - a.x))
      }
    }
    xs.sort((p, q) => p - q)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const left = Math.max(0, Math.ceil(xs[k] - 0.5))
      const right = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5))
      for (let px = left; px <= right; px++) out[py * W + px] = value
    }
  }
}

/**
 * 在 manualMask 上重放一个操作，返回新 mask；1=手动擦除，0=可恢复。
 * erase/restore 用半径步长插值出连续胶囊，rect 直接填矩形。
 * keep-rect / keep-polygon 为「抠图」：整幅先置为擦除，再把选区内置为保留，
 * 之后可继续用 erase/restore 修边；非法参数不改变现有遮罩。
 */
export function applyOperation(manualMask, width, height, op) {
  const W = toDimension(width)
  const H = toDimension(height)
  const out = new Uint8Array(W * H)
  if (!W || !H || !manualMask) return out
  const limit = Math.min(manualMask.length, out.length)
  for (let i = 0; i < limit; i++) out[i] = manualMask[i] === 1 ? 1 : 0
  if (!op) return out

  if (op.type === 'keep-rect') {
    const x = Number(op.x)
    const y = Number(op.y)
    const w = Number(op.w)
    const h = Number(op.h)
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return out
    out.fill(1)
    const x0 = Math.max(0, Math.floor(x))
    const y0 = Math.max(0, Math.floor(y))
    const x1 = Math.min(W, Math.ceil(x + w))
    const y1 = Math.min(H, Math.ceil(y + h))
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) out[py * W + px] = 0
    }
    return out
  }

  if (op.type === 'keep-polygon') {
    const points = (Array.isArray(op.points) ? op.points : []).map(finitePoint).filter(Boolean)
    if (points.length < 3) return out
    out.fill(1)
    fillPolygon(out, W, H, points, 0)
    return out
  }

  if (op.type === 'rect') {
    const x = Number(op.x)
    const y = Number(op.y)
    const w = Number(op.w)
    const h = Number(op.h)
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return out
    const x0 = Math.max(0, Math.floor(x))
    const y0 = Math.max(0, Math.floor(y))
    const x1 = Math.min(W, Math.ceil(x + w))
    const y1 = Math.min(H, Math.ceil(y + h))
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) out[py * W + px] = 1
    }
    return out
  }

  if (op.type !== 'erase' && op.type !== 'restore') return out
  const rawRadius = Number(op.radius)
  const radius = Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 0
  const value = op.type === 'erase' ? 1 : 0
  const points = Array.isArray(op.points) ? op.points : []
  if (!points.length) return out

  const paintDisc = (cx, cy) => {
    const left = Math.max(0, Math.floor(cx - radius))
    const right = Math.min(W - 1, Math.ceil(cx + radius))
    const top = Math.max(0, Math.floor(cy - radius))
    const bottom = Math.min(H - 1, Math.ceil(cy + radius))
    for (let py = top; py <= bottom; py++) {
      for (let px = left; px <= right; px++) {
        const dx = px - cx
        const dy = py - cy
        if (dx * dx + dy * dy <= radius * radius) out[py * W + px] = value
      }
    }
  }

  let prev = null
  for (let i = 0; i < points.length; i++) {
    const cur = finitePoint(points[i])
    if (!cur) continue
    if (!prev) {
      paintDisc(cur.x, cur.y)
      prev = cur
      continue
    }
    const dist = Math.hypot(cur.x - prev.x, cur.y - prev.y)
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius / 2)))
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      paintDisc(prev.x + (cur.x - prev.x) * t, prev.y + (cur.y - prev.y) * t)
    }
    prev = cur
  }
  return out
}

/**
 * 从全 0 开始重放前 upto 个操作；撤销/重做只需改变 upto。
 */
export function buildManualMask(width, height, ops, upto = ops?.length ?? 0) {
  const W = toDimension(width)
  const H = toDimension(height)
  const list = Array.isArray(ops) ? ops : []
  const rawEnd = Math.floor(Number(upto))
  const end = Math.max(0, Math.min(list.length, Number.isFinite(rawEnd) ? rawEnd : 0))
  let mask = new Uint8Array(W * H)
  for (let i = 0; i < end; i++) mask = applyOperation(mask, W, H, list[i])
  return mask
}

/**
 * 自动背景与手动擦除取并集后把 alpha 置 0；restore 只作用于手动层。
 */
export function applyMasksToImageData(rgba, width, height, baseMask, manualMask) {
  const W = toDimension(width)
  const H = toDimension(height)
  const total = W * H
  const out = new Uint8ClampedArray(total * 4)
  if (rgba) {
    const limit = Math.min(out.length, rgba.length || 0)
    for (let i = 0; i < limit; i++) out[i] = rgba[i]
  }
  for (let i = 0; i < total; i++) {
    if (baseMask?.[i] === 1 || manualMask?.[i] === 1) out[i * 4 + 3] = 0
  }
  return out
}

/**
 * 按 bbox 逐行拷贝 RGBA 子图；bbox 会夹到画布内，截断的 rgba 只复制实际存在的字节。
 */
export function cropToBounds(rgba, width, height, bbox) {
  const empty = { width: 0, height: 0, data: new Uint8ClampedArray(0) }
  const W = toDimension(width)
  const H = toDimension(height)
  if (!W || !H || !rgba || !bbox) return empty
  const bx = Number(bbox.x)
  const by = Number(bbox.y)
  const bw = Number(bbox.w)
  const bh = Number(bbox.h)
  if (![bx, by, bw, bh].every(Number.isFinite) || bw <= 0 || bh <= 0) return empty

  const x0 = Math.max(0, Math.floor(bx))
  const y0 = Math.max(0, Math.floor(by))
  const x1 = Math.min(W, Math.floor(bx + bw))
  const y1 = Math.min(H, Math.floor(by + bh))
  if (x1 <= x0 || y1 <= y0) return empty

  let available = 0
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const si = (y * W + x) * 4
      for (let c = 0; c < 4; c++) if (si + c < rgba.length) available++
    }
  }
  const data = new Uint8ClampedArray(available)
  let d = 0
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const si = (y * W + x) * 4
      for (let c = 0; c < 4; c++) {
        if (si + c < rgba.length) data[d++] = rgba[si + c]
      }
    }
  }
  return { width: x1 - x0, height: y1 - y0, data }
}

/**
 * 去掉扩展名并输出 -clean.png；空名或无扩展名统一用 image-clean.png。
 */
export function cleanFileName(name) {
  const base = String(name ?? '').trim()
  const dot = base.lastIndexOf('.')
  const stem = dot > 0 ? base.slice(0, dot) : ''
  return stem ? `${stem}-clean.png` : 'image-clean.png'
}

/**
 * 超出字节预算时降一级导出；已是最低档仍超限则返回 null。
 */
export function chooseExportSide(currentMaxSide, byteSize, maxBytes = PNG_MAX_BYTES) {
  if (byteSize <= maxBytes) return currentMaxSide
  if (currentMaxSide > EXPORT_FALLBACK_SIDE) return EXPORT_FALLBACK_SIDE
  return null
}
