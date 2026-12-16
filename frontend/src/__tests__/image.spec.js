import { describe, it, expect } from 'vitest'
import { resolveImageUrl, resolveApiOrigin } from '@/utils/image'

describe('resolveImageUrl', () => {
  it('把 /uploads 相对路径解析到后端 origin', () => {
    const base = resolveApiOrigin('http://localhost:3001/api')
    expect(resolveImageUrl('/uploads/a.png', 'http://localhost:3001/api'))
      .toBe(`${base}/uploads/a.png`)
  })

  it('支持自定义 API base', () => {
    expect(resolveImageUrl('/uploads/b.jpg', 'https://api.example.com/v1/api'))
      .toBe('https://api.example.com/v1/uploads/b.jpg')
  })

  it('http(s) 绝对地址原样返回', () => {
    expect(resolveImageUrl('https://cdn.x.com/p.png', 'http://localhost:3001/api'))
      .toBe('https://cdn.x.com/p.png')
  })

  it('blob/data 本地地址原样返回（用于本地预览）', () => {
    expect(resolveImageUrl('blob:http://localhost:5173/abc', 'http://localhost:3001/api'))
      .toBe('blob:http://localhost:5173/abc')
    expect(resolveImageUrl('data:image/png;base64,xxx', 'http://localhost:3001/api'))
      .toBe('data:image/png;base64,xxx')
  })

  it('空值返回空字符串', () => {
    expect(resolveImageUrl('', 'http://localhost:3001/api')).toBe('')
    expect(resolveImageUrl(null, 'http://localhost:3001/api')).toBe('')
  })

  it('相对 API base（如 /api）时，图片仍用相对路径（同域部署）', () => {
    expect(resolveImageUrl('/uploads/c.png', '/api')).toBe('/uploads/c.png')
  })
})
