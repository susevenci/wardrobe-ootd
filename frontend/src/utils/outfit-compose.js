// 整套穿搭 Canvas 合成：把各部位最外层衣物去底后按“上装压裤腰、鞋在裤脚前”的位置关系排布成一张图。
// 所有步骤都不依赖外部服务；图片无法去底（背景不均匀 / 跨域 / 没有 canvas）时退化为白底圆角卡片模式。

const DRAW_ORDER = ['accessory', 'bottom', 'top', 'shoes']
const BOARD_SLOTS = ['top', 'bottom', 'shoes', 'accessory']

const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/**
 * 按 slot 分组，组内按 sort_order 升序（缺失时保持原顺序），非法 slot 忽略。
 */
export function boardFromItems(items = []) {
  const board = { top: [], bottom: [], shoes: [], accessory: [] }
  ;(items || []).forEach((it) => {
    if (!it || !BOARD_SLOTS.includes(it.slot)) return
    board[it.slot].push(it)
  })
  for (const slot of BOARD_SLOTS) {
    const list = board[slot]
    if (list.length < 2) continue
    const indexed = list.map((it, idx) => ({ it, idx }))
    const hasOrder = indexed.some(({ it }) => typeof it.sort_order === 'number')
    if (!hasOrder) continue
    indexed.sort((a, b) => {
      const ao = typeof a.it.sort_order === 'number'
      const bo = typeof b.it.sort_order === 'number'
      if (ao && bo) return a.it.sort_order - b.it.sort_order || a.idx - b.idx
      if (ao !== bo) return ao ? -1 : 1
      return a.idx - b.idx
    })
    board[slot] = indexed.map(({ it }) => it)
  }
  return board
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
 * 按各部位实际尺寸计算合成图中的位置（均取整且完全落在画布内）。
 */
export function computeLookLayout(sizes = {}, W = 750, H = 1000) {
  const layout = {}

  const place = (slot, size, region, anchor) => {
    if (!size || !(size.w > 0) || !(size.h > 0)) return
    const scale = Math.min(region.w / size.w, region.h / size.h)
    let w = Math.max(1, Math.round(size.w * scale))
    let h = Math.max(1, Math.round(size.h * scale))
    w = Math.min(w, Math.round(region.w), W)
    h = Math.min(h, Math.round(region.h), H)
    let x
    let y
    if (anchor === 'bottom') {
      x = region.x + (region.w - w) / 2
      y = region.y + region.h - h
    } else if (anchor === 'top') {
      x = region.x + (region.w - w) / 2
      y = region.y
    } else {
      x = region.x + (region.w - w) / 2
      y = region.y + (region.h - h) / 2
    }
    x = Math.round(x)
    y = Math.round(y)
    x = Math.min(Math.max(0, x), W - w)
    y = Math.min(Math.max(0, y), H - h)
    layout[slot] = { x, y, w, h }
  }

  const rect = (x0, y0, x1, y1) => ({
    x: x0 * W, y: y0 * H, w: (x1 - x0) * W, h: (y1 - y0) * H,
  })

  if (sizes.accessory) place('accessory', sizes.accessory, rect(0.76, 0.06, 0.96, 0.28), 'center')
  if (sizes.bottom) place('bottom', sizes.bottom, rect(0.23, 0.36, 0.77, 0.88), 'top')
  if (sizes.top) place('top', sizes.top, rect(0.20, 0.06, 0.80, 0.50), 'top')
  if (sizes.shoes) place('shoes', sizes.shoes, rect(0.27, 0.80, 0.73, 0.97), 'bottom')

  return layout
}

/**
 * 把图片画到离屏 canvas（≤ maxSide）并去底裁切。返回 { canvas, ok, tainted? }。
 */
export async function cutoutImage(img, { maxSide = 512 } = {}) {
  const nw = img?.naturalWidth || img?.width || 0
  const nh = img?.naturalHeight || img?.height || 0
  if (!nw || !nh || typeof document === 'undefined') return { canvas: null, ok: false }

  const scale = Math.min(1, maxSide / Math.max(nw, nh))
  const w = Math.max(1, Math.round(nw * scale))
  const h = Math.max(1, Math.round(nh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null
  if (!ctx) return { canvas, ok: false }

  ctx.drawImage(img, 0, 0, w, h)
  let imageData
  try {
    imageData = ctx.getImageData(0, 0, w, h)
  } catch (e) {
    if (e && (e.name === 'SecurityError' || /tainted/i.test(String(e.message || '')))) {
      return { canvas, ok: false, tainted: true }
    }
    return { canvas, ok: false }
  }

  const res = removeBackgroundMask(w, h, imageData.data)
  if (!res.ok) return { canvas, ok: false }

  const { bbox, mask } = res
  const out = document.createElement('canvas')
  out.width = bbox.w
  out.height = bbox.h
  const octx = typeof out.getContext === 'function' ? out.getContext('2d') : null
  if (!octx) return { canvas, ok: false }
  const outData = octx.createImageData(bbox.w, bbox.h)
  for (let y = 0; y < bbox.h; y++) {
    for (let x = 0; x < bbox.w; x++) {
      const sx = bbox.x + x
      const sy = bbox.y + y
      const si = (sy * w + sx) * 4
      const di = (y * bbox.w + x) * 4
      outData.data[di] = imageData.data[si]
      outData.data[di + 1] = imageData.data[si + 1]
      outData.data[di + 2] = imageData.data[si + 2]
      outData.data[di + 3] = mask[sy * w + sx] ? 0 : imageData.data[si + 3]
    }
  }
  octx.putImageData(outData, 0, 0)
  return { canvas: out, ok: true }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    if (!src || typeof Image === 'undefined') {
      reject(new Error('no image src'))
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image load failed'))
    img.src = src
  })
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius)
    return
  }
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.arcTo(x + w, y, x + w, y + radius, radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

/**
 * 合成整套穿搭图。返回 { canvas, usedFallback }。
 */
export async function composeOutfit(board, { width = 750, height = 1000, resolveUrl = (u) => u } = {}) {
  if (typeof document === 'undefined') return { canvas: null, usedFallback: true }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null
  if (!ctx) return { canvas, usedFallback: true }

  ctx.fillStyle = '#f6f2ec'
  ctx.fillRect(0, 0, width, height)

  let usedFallback = false
  let tainted = false
  const pieces = []

  for (const slot of DRAW_ORDER) {
    const list = board?.[slot] || []
    const item = list[list.length - 1]
    if (!item?.image_url) continue
    let img
    try {
      img = await loadImage(resolveUrl(item.image_url))
    } catch {
      continue
    }
    let source = img
    let cut = false
    if (!tainted) {
      const res = await cutoutImage(img)
      if (res.tainted) tainted = true
      if (res.ok && res.canvas) {
        source = res.canvas
        cut = true
      }
    }
    if (!cut) usedFallback = true
    const w = cut ? source.width : (img.naturalWidth || img.width || 0)
    const h = cut ? source.height : (img.naturalHeight || img.height || 0)
    if (!w || !h) continue
    pieces.push({ slot, source, cut, w, h })
  }

  const sizes = {}
  for (const p of pieces) sizes[p.slot] = { w: p.w, h: p.h }
  const layout = computeLookLayout(sizes, width, height)

  const radius = 0.032 * width
  for (const p of pieces) {
    const rect = layout[p.slot]
    if (!rect) continue
    ctx.save()
    ctx.shadowColor = 'rgba(60,40,25,.16)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 10
    if (p.cut) {
      ctx.drawImage(p.source, rect.x, rect.y, rect.w, rect.h)
    } else {
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, radius)
      ctx.fillStyle = '#fff'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.save()
      ctx.clip()
      const scale = Math.max(rect.w / p.w, rect.h / p.h)
      const dw = p.w * scale
      const dh = p.h * scale
      ctx.drawImage(
        p.source,
        rect.x + (rect.w - dw) / 2,
        rect.y + (rect.h - dh) / 2,
        dw,
        dh,
      )
      ctx.restore()
    }
    ctx.restore()
  }

  return { canvas, usedFallback }
}