import { describe, it, expect } from 'vitest'
import { compressImageFile } from '@/utils/image-compress'

describe('image-compress 上传前压缩', () => {
  it('非图片文件原样返回', async () => {
    const f = new File(['hello'], 'a.txt', { type: 'text/plain' })
    expect(await compressImageFile(f)).toBe(f)
  })

  it('图片解码失败时原样返回而不是抛错', async () => {
    const origImage = globalThis.Image
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
    URL.createObjectURL = () => 'blob:mock'
    URL.revokeObjectURL = () => {}
    globalThis.Image = class {
      set src(_v) {
        setTimeout(() => this.onerror && this.onerror(new Error('decode failed')), 0)
      }
    }
    try {
      const f = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' })
      expect(await compressImageFile(f)).toBe(f)
    } finally {
      globalThis.Image = origImage
      URL.createObjectURL = origCreate
      URL.revokeObjectURL = origRevoke
    }
  })
})