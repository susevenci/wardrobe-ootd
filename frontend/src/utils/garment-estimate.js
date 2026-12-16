// 本地标签估算：文件名关键词 + 图片主色 + 宽高比，不依赖任何外部服务。
// 估算只是“尽量帮用户填好默认值”，拿不准的部位会标记 confident=false 供界面提示「待确认」。

const SLOT_RULES = [
  { slot: 'shoes', re: /鞋|靴|sneaker|shoe|boot|sandal/i },
  { slot: 'accessory', re: /包|帽|围巾|腰带|皮带|领带|首饰|项链|戒指|手表|眼镜|bag|hat|scarf|belt|watch|glasses/i },
  { slot: 'bottom', re: /裤|裙|jeans|pants|trousers|skirt|shorts/i },
  { slot: 'top', re: /衣|衫|T恤|外套|夹克|大衣|羽绒|卫衣|毛衣|针织|衬衫|吊带|背心|shirt|tee|jacket|coat|sweater|hoodie|cardigan|top/i },
]

export function cleanNameFromFile(fileName) {
  const base = String(fileName || '').replace(/\.[^.]+$/, '').trim()
  return base || '未命名衣物'
}

export function guessSlotFromName(name) {
  const text = String(name || '')
  for (const rule of SLOT_RULES) {
    if (rule.re.test(text)) return { slot: rule.slot, confident: true }
  }
  return null
}

export function guessSeasonFromName(name) {
  const text = String(name || '')
  if (/羽绒|棉服|毛呢|毛衣|毛领/.test(text)) return 'winter'
  if (/短袖|T恤|吊带|背心|短裤|凉鞋/.test(text)) return 'summer'
  if (/夹克|开衫|卫衣|风衣|针织/.test(text)) return 'autumn'
  return 'all'
}

export function guessLayerFromName(name, slot) {
  const text = String(name || '')
  if (slot === 'top') {
    if (/外套|夹克|大衣|羽绒|开衫|coat|jacket|cardigan/i.test(text)) return 'outer'
    if (/吊带|背心|T恤|打底/.test(text)) return 'base'
  }
  return 'na'
}

export function guessSlotFromShape(ratio) {
  if (Number.isFinite(ratio) && ratio > 1.25) return { slot: 'shoes', confident: false }
  return null
}

const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const pixelAt = (data, idx) => [data[idx * 4], data[idx * 4 + 1], data[idx * 4 + 2]]

/**
 * 从四边泛洪去除均匀背景。返回 Uint8Array（1=背景，0=前景）；不可靠时返回 null。
 */
export function removeBackgroundMask(width, height, rgba, tolerance = 28) {
  const total = width * height
  if (!width || !height || !rgba || rgba.length < total * 4) return null

  const corners = [
    (0) * 4,
    ((width - 1)) * 4,
    ((height - 1) * width) * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ].map((i) => [rgba[i], rgba[i + 1], rgba[i + 2]])

  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (colorDist(corners[i], corners[j]) > 40) return null
    }
  }
  const ref = [0, 1, 2].map((c) => Math.round((corners[0][c] + corners[1][c] + corners[2][c] + corners[3][c]) / 4))

  const mask = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0
  const refTolerance = 60

  const tryPush = (idx) => {
    if (mask[idx]) return
    const p = pixelAt(rgba, idx)
    if (colorDist(p, ref) > refTolerance) return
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
    const cur = pixelAt(rgba, idx)
    const neighbors = []
    if (x > 0) neighbors.push(idx - 1)
    if (x < width - 1) neighbors.push(idx + 1)
    if (y > 0) neighbors.push(idx - width)
    if (y < height - 1) neighbors.push(idx + width)
    for (const n of neighbors) {
      if (mask[n]) continue
      const p = pixelAt(rgba, n)
      if (colorDist(p, cur) <= tolerance && colorDist(p, ref) <= refTolerance) {
        mask[n] = 1
        queue[tail++] = n
      }
    }
  }

  const ratio = tail / total
  if (ratio < 0.04 || ratio > 0.9) return null
  return mask
}

function colorBucket(r, g, b) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const v = max
  const s = max === 0 ? 0 : (max - min) / max
  if (v < 0.2) return 'black'
  if (s < 0.12) return v > 0.86 ? 'white' : 'gray'

  const delta = max - min
  let h
  if (max === rn) h = 60 * (((gn - bn) / delta) % 6)
  else if (max === gn) h = 60 * ((bn - rn) / delta + 2)
  else h = 60 * ((rn - gn) / delta + 4)
  if (h < 0) h += 360

  if (h < 10 || h >= 355) return 'red'
  if (h < 25) return 'brown'
  if (h < 65) return v >= 0.62 ? 'beige' : 'brown'
  if (h < 170) return 'green'
  if (h < 290) return 'blue'
  if (h < 355) return 'pink'
  return 'other'
}

export function classifyColor(rgba, mask = null) {
  if (!rgba || !rgba.length) return 'other'
  const counts = {}
  const n = Math.floor(rgba.length / 4)
  for (let i = 0; i < n; i++) {
    if (mask && mask[i]) continue
    const alpha = rgba[i * 4 + 3]
    if (alpha === 0) continue
    const bucket = colorBucket(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2])
    counts[bucket] = (counts[bucket] || 0) + 1
  }
  let best = null
  let bestCount = 0
  for (const [key, count] of Object.entries(counts)) {
    if (count > bestCount) {
      best = key
      bestCount = count
    }
  }
  return best || 'other'
}

async function analyzeImageFile(file) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null
  const url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
  if (!url) return null
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('image load failed'))
      el.src = url
    })
    const naturalW = img.naturalWidth || 0
    const naturalH = img.naturalHeight || 0
    if (!naturalW || !naturalH) return null
    const scale = Math.min(1, 128 / Math.max(naturalW, naturalH))
    const w = Math.max(1, Math.round(naturalW * scale))
    const h = Math.max(1, Math.round(naturalH * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, w, h)
    const imageData = ctx.getImageData(0, 0, w, h)
    const mask = removeBackgroundMask(w, h, imageData.data)
    return {
      ratio: naturalW / naturalH,
      color: classifyColor(imageData.data, mask),
    }
  } catch {
    return null
  } finally {
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url)
  }
}

export async function estimateGarment(file) {
  const fallback = {
    name: cleanNameFromFile(file?.name || ''),
    slot: 'top',
    slotConfident: false,
    color: 'other',
    season: 'all',
    occasion: 'all',
    layer: 'na',
  }
  try {
    const name = fallback.name
    const byName = guessSlotFromName(name)
    const info = await analyzeImageFile(file)
    const color = info?.color || 'other'
    const ratio = info?.ratio ?? null

    let slot = 'top'
    let slotConfident = false
    if (byName) {
      slot = byName.slot
      slotConfident = byName.confident
    } else {
      const byShape = ratio ? guessSlotFromShape(ratio) : null
      if (byShape) {
        slot = byShape.slot
        slotConfident = byShape.confident
      }
    }

    return {
      name,
      slot,
      slotConfident,
      color,
      season: guessSeasonFromName(name),
      occasion: 'all',
      layer: guessLayerFromName(name, slot),
    }
  } catch {
    return fallback
  }
}