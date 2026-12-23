/**
 * Lottie 动画数据加载与运行时换色
 *
 * 不直接修改下载的 JSON 文件：每次加载都深拷贝后按品牌色板重映射颜色数组，
 * 保证 hanger / success 两个动画与「法式复古衣橱」配色一致。
 */
import hangerRaw from '@/assets/lottie/hanger.json'
import successRaw from '@/assets/lottie/success.json'

const SOURCES = {
  hanger: hangerRaw,
  success: successRaw,
}

function hexToRgba(hex, alpha = 1) {
  const n = Number.parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha]
}

/** 每个动画的「原始色 → 品牌色」映射；通道容差 0.03 兼容浮点舍入 */
const PALETTES = {
  hanger: [
    { from: [0, 0, 0, 1], to: hexToRgba('#2b211b') },
    { from: [1, 1, 1, 1], to: hexToRgba('#fff8ee') },
    {
      from: [0.963032382142, 0.564931054209, 0.241727133358, 1],
      to: hexToRgba('#9a5238'),
    },
  ],
  success: [
    {
      from: [0.301960784314, 0.937254961799, 0.188235309077, 1],
      to: hexToRgba('#5f6648'),
    },
    { from: [1, 1, 1, 1], to: hexToRgba('#fff8ee') },
  ],
}

const TOLERANCE = 0.03

function isColorArray(value) {
  return (
    Array.isArray(value) &&
    (value.length === 3 || value.length === 4) &&
    value.every((n) => typeof n === 'number' && n >= 0 && n <= 1)
  )
}

function mapColor(rgba, palette) {
  const entry = palette.find(
    ({ from }) =>
      from.length === rgba.length &&
      from.every((channel, i) => Math.abs(channel - rgba[i]) <= TOLERANCE),
  )
  if (!entry) return rgba
  return rgba.map((_, i) => (i < 3 ? entry.to[i] : (rgba[i] ?? 1)))
}

/**
 * 深拷贝 Lottie 数据并把颜色按动画名重映射。
 * @param {object} data 原始 Lottie JSON
 * @param {'hanger'|'success'} name 动画名
 * @returns {object} 新的 Lottie 数据对象；无匹配色板时返回深拷贝
 */
export function recolorLottie(data, name) {
  const palette = PALETTES[name]
  if (!data || typeof data !== 'object') return data
  const cloned = JSON.parse(JSON.stringify(data))
  if (!palette) return cloned

  function walk(node) {
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }
    if (!node || typeof node !== 'object') return

    // Lottie 颜色属性形如 { a: 0, k: [r, g, b, a] } 或 { a: 1, k: [{ t, s: [...], e: [...] }] }
    if (node.c && typeof node.c === 'object' && Array.isArray(node.c.k)) {
      const k = node.c.k
      if (isColorArray(k)) {
        node.c.k = mapColor(k, palette)
      } else {
        for (const keyframe of k) {
          if (!keyframe || typeof keyframe !== 'object') continue
          if (isColorArray(keyframe.s)) keyframe.s = mapColor(keyframe.s, palette)
          if (isColorArray(keyframe.e)) keyframe.e = mapColor(keyframe.e, palette)
        }
      }
    }

    for (const value of Object.values(node)) walk(value)
  }

  walk(cloned)
  return cloned
}

/** 返回可交给 lottie-web 的、已换色的动画数据 */
export function loadLottieData(name) {
  const source = SOURCES[name]
  if (!source) return null
  return recolorLottie(source, name)
}

export default { recolorLottie, loadLottieData }
