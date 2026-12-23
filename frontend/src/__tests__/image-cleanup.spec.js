import { it, expect } from 'vitest'
import {
  PNG_MAX_BYTES, removeBackgroundMask, keepMainSubject, foregroundBBox,
  buildManualMask, applyMasksToImageData, cropToBounds, cleanFileName, chooseExportSide,
} from '@/utils/image-cleanup'

const maskOf = (w, h, fn) => {
  const m = new Uint8Array(w * h); fn(m); return m
}

it('removeBackgroundMask：位置参数语义下白底黑方块去底正常', () => {
  const W = 8, H = 8
  const rgba = new Uint8ClampedArray(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    rgba.set([255, 255, 255, 255], i * 4)
  }
  for (let y = 2; y < 6; y++) {
    for (let x = 2; x < 6; x++) {
      rgba.set([0, 0, 0, 255], (y * W + x) * 4)
    }
  }
  const r = removeBackgroundMask(W, H, rgba)
  expect(r.ok).toBe(true)
  expect(r.mask[r.mask.length - 1]).toBe(1)
  expect(r.mask[4 * W + 4]).toBe(0)
})

it('keepMainSubject：剔除与主体不相连的小前景块并收缩包围盒', () => {
  const W = 60, H = 60
  const mask = new Uint8Array(W * H).fill(1) // 1=背景
  const paint = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * W + x] = 0 }
  paint(15, 15, 35, 35) // 主体 400 px
  paint(50, 2, 53, 5)   // 9 px 零散“文字”
  paint(2, 50, 5, 53)   // 9 px 零散“水印”
  paint(53, 53, 56, 56) // 9 px 零散噪点
  const kept = keepMainSubject(mask, W, H)
  expect(kept[20 * W + 20]).toBe(0)
  for (const [x, y] of [[51, 3], [3, 51], [54, 54]]) expect(kept[y * W + x]).toBe(1)
  const bbox = foregroundBBox(kept, W, H, 2)
  expect(bbox).toEqual({ x: 13, y: 13, w: 24, h: 24 })
  expect(mask[3 * W + 51]).toBe(0) // 不修改入参
})

it('buildManualMask：erase/restore/rect 生效，upto 模拟撤销重做', () => {
  const ops = [
    { type: 'erase', points: [{ x: 10, y: 10 }], radius: 3 },
    { type: 'rect', x: 20, y: 20, w: 5, h: 5 },
    { type: 'restore', points: [{ x: 10, y: 10 }], radius: 3 },
  ]
  const m1 = buildManualMask(40, 40, ops, 1)
  expect(m1[10 * 40 + 10]).toBe(1)
  const m2 = buildManualMask(40, 40, ops, 2)
  expect(m2[22 * 40 + 22]).toBe(1)
  const m3 = buildManualMask(40, 40, ops, 3)
  expect(m3[10 * 40 + 10]).toBe(0)
  expect(m3[22 * 40 + 22]).toBe(1)
})

it('buildManualMask：keep-rect 只保留框内、擦除框外，且 upto 支持撤销重做', () => {
  const ops = [
    { type: 'keep-rect', x: 10, y: 10, w: 20, h: 20 },
    { type: 'erase', points: [{ x: 12, y: 12 }], radius: 2 },
  ]
  const m1 = buildManualMask(40, 40, ops, 1)
  expect(m1[20 * 40 + 20]).toBe(0) // 框内保留
  expect(m1[5 * 40 + 5]).toBe(1)   // 框外擦除
  expect(m1[35 * 40 + 35]).toBe(1)
  const m2 = buildManualMask(40, 40, ops, 2)
  expect(m2[12 * 40 + 12]).toBe(1) // 后续橡皮擦可继续修边
  expect(m2[20 * 40 + 20]).toBe(0)
})

it('buildManualMask：keep-polygon 沿多边形只保留选区内、擦除选区外', () => {
  const ops = [
    { type: 'keep-polygon', points: [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 20, y: 30 }] },
  ]
  const m = buildManualMask(40, 40, ops, 1)
  expect(m[15 * 40 + 20]).toBe(0) // 三角形内部保留
  expect(m[25 * 40 + 20]).toBe(0)
  expect(m[5 * 40 + 20]).toBe(1)  // 三角形上方擦除
  expect(m[35 * 40 + 20]).toBe(1) // 三角形下方擦除
  expect(m[15 * 40 + 35]).toBe(1) // 三角形右侧擦除
})

it('buildManualMask：keep 操作后 restore 可恢复选区内被擦掉的部分，退化操作不改遮罩', () => {
  const ops = [
    { type: 'keep-rect', x: 5, y: 5, w: 20, h: 20 },
    { type: 'restore', points: [{ x: 30, y: 30 }], radius: 2 },
  ]
  const m = buildManualMask(40, 40, ops, 2)
  expect(m[30 * 40 + 30]).toBe(0) // 框外被 restore 恢复为前景
  expect(m[2 * 40 + 2]).toBe(1)   // 其余框外仍擦除

  const degenerate = buildManualMask(40, 40, [
    { type: 'keep-rect', x: 5, y: 5, w: 0, h: 0 },
    { type: 'keep-polygon', points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] },
  ], 2)
  expect(degenerate[2 * 40 + 2]).toBe(0) // 非法参数不改变遮罩
})

it('applyMasksToImageData：自动去底与手动擦除都变透明，restore 不能恢复自动去底的背景', () => {
  const W = 4, H = 1
  const rgba = new Uint8ClampedArray(W * H * 4).fill(200)
  const baseMask = maskOf(W, H, (m) => { m[0] = 1 }) // 第 0 像素是自动去底背景
  const manualMask = maskOf(W, H, (m) => { m[1] = 1; m[2] = 0 }) // 第 1 像素手动擦除
  const out = applyMasksToImageData(rgba, W, H, baseMask, manualMask)
  expect(out[3]).toBe(0)
  expect(out[1 * 4 + 3]).toBe(0)
  expect(out[2 * 4 + 3]).toBe(200)
  expect(out[3 * 4 + 3]).toBe(200)
})

it('foregroundBBox 空前景返回 null；cropToBounds 用完整 RGBA 拷贝正确子图', () => {
  const empty = new Uint8Array(16).fill(1)
  expect(foregroundBBox(empty, 4, 4)).toBeNull()
  const rgba = new Uint8ClampedArray(4 * 4 * 4)
  for (let i = 0; i < rgba.length; i++) rgba[i] = i
  const crop = cropToBounds(rgba, 4, 4, { x: 1, y: 1, w: 2, h: 2 })
  expect(crop.width).toBe(2); expect(crop.height).toBe(2)
  expect(Array.from(crop.data)).toEqual([
    20, 21, 22, 23, 24, 25, 26, 27,
    36, 37, 38, 39, 40, 41, 42, 43,
  ])
})

it('cleanFileName 与 chooseExportSide 的导出策略', () => {
  expect(cleanFileName('外套.JPG')).toBe('外套-clean.png')
  expect(cleanFileName('')).toBe('image-clean.png')
  expect(chooseExportSide(1600, 1024)).toBe(1600)
  expect(chooseExportSide(1600, PNG_MAX_BYTES + 1)).toBe(1000)
  expect(chooseExportSide(1000, PNG_MAX_BYTES + 1)).toBeNull()
})
