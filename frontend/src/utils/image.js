// 把后端返回的图片路径解析为浏览器可访问的完整地址。
// 后端 image_url 形如 /uploads/xxx.png；前端与后端可能不同源，需拼到后端 origin。

// 从 API base 推导后端 origin：去掉末尾的 /api（或 /v1/api）路径段
export function resolveApiOrigin(apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api') {
  if (!apiBase) return ''
  // 绝对 URL：解析后去掉 api 路径
  if (/^https?:\/\//i.test(apiBase)) {
    const u = new URL(apiBase)
    const pathname = u.pathname.replace(/\/+$/, '').replace(/\/api$/i, '')
    return `${u.origin}${pathname}`
  }
  // 相对 base（如 /api，同域部署）：返回空 origin，图片继续用相对路径
  if (/^\/api(\/|$)/i.test(apiBase)) return ''
  return ''
}

export function resolveImageUrl(path, apiBase = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api') {
  if (!path) return ''
  // 绝对地址或本地预览地址原样返回
  if (/^(https?:\/\/|blob:|data:)/i.test(path)) return path
  const origin = resolveApiOrigin(apiBase)
  if (!origin) return path // 同域部署，相对路径直接可用
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${origin}${normalized}`
}
