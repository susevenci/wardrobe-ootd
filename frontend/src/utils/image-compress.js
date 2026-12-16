// 上传前压缩图片：最长边超过 maxSide 或体积超过 maxBytes 时等比缩放并转 JPEG。
// 任何一步失败都返回原文件，不阻塞上传。

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
    if (!url) {
      reject(new Error('objectURL unavailable'))
      return
    }
    const img = new Image()
    img.onload = () => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url)
      reject(new Error('image decode failed'))
    }
    img.src = url
  })
}

export async function compressImageFile(file, {
  maxSide = 1600,
  maxBytes = 1.5 * 1024 * 1024,
  quality = 0.85,
} = {}) {
  if (!file || !file.type || !file.type.startsWith('image/')) return file
  try {
    const img = await loadImage(file)
    const w = img.naturalWidth || img.width || 0
    const h = img.naturalHeight || img.height || 0
    if (!w || !h) return file
    if (w <= maxSide && h <= maxSide && file.size <= maxBytes) return file

    const scale = Math.min(1, maxSide / Math.max(w, h))
    const cw = Math.max(1, Math.round(w * scale))
    const ch = Math.max(1, Math.round(h * scale))
    const canvas = document.createElement('canvas')
    canvas.width = cw
    canvas.height = ch
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, cw, ch)
    ctx.drawImage(img, 0, 0, cw, ch)

    const blob = await new Promise((resolve) => {
      if (typeof canvas.toBlob !== 'function') {
        resolve(null)
        return
      }
      canvas.toBlob(resolve, 'image/jpeg', quality)
    })
    if (!blob) return file
    const name = `${String(file.name || 'image').replace(/\.[^.]+$/, '')}.jpg`
    return new File([blob], name, { type: 'image/jpeg' })
  } catch {
    return file
  }
}