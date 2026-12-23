/**
 * 本地图标注册表
 *
 * 用 Vite 的 `?raw` glob 把 `src/assets/icons/*.svg` 读成字符串，运行时只渲染本地可信 SVG，
 * 不发任何外网请求。构建时会把所有图标内联进 bundle。
 */
const modules = import.meta.glob('../assets/icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** 只替换纯黑/近黑，保留 `fill="none"` 与 mask 里的白色 */
const BLACK_COLOR_ATTR = /(stroke|fill)="#(?:000|000000|111|111111)"/g

function normalizeSvg(raw) {
  let svg = String(raw).trim()

  // 根节点：去掉 IconScout 导出的 id、固定宽高，补上 1em 尺寸与无障碍属性
  svg = svg.replace(/^<svg\b[^>]*>/, (tag) => {
    return tag
      .replace(/\sid="[^"]*"/, '')
      .replace(/\swidth="[^"]*"/, '')
      .replace(/\sheight="[^"]*"/, '')
      .replace(
        /^<svg/,
        '<svg width="1em" height="1em" aria-hidden="true" focusable="false"',
      )
  })

  // 描边/填充统一跟随 currentColor
  svg = svg.replace(BLACK_COLOR_ATTR, (_, attr) => `${attr}="currentColor"`)

  return svg
}

const registry = Object.create(null)

for (const [path, raw] of Object.entries(modules)) {
  const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.svg$/, '')
  registry[name] = normalizeSvg(raw)
}

/** 38 个可用图标名（已排序），供调试与测试使用 */
export const ICON_NAMES = Object.keys(registry).sort()

/**
 * 取图标 SVG 字符串。
 * @param {string} name 图标名，不含 `.svg` 后缀
 * @returns {string} 规范化后的 SVG 字符串；未知图标返回空字符串
 */
export function getIcon(name) {
  if (typeof name !== 'string' || !name) return ''
  return registry[name] ?? ''
}

export default { getIcon, ICON_NAMES }