import { it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import GarmentForm from '@/components/GarmentForm.vue'
import { garmentsApi } from '@/api/garments'
import { compressImageFile } from '@/utils/image-compress'

vi.mock('@/utils/garment-estimate', () => ({ estimateGarment: vi.fn(async () => ({ name: '估算名', slot: 'top', slotConfident: true, color: 'black', season: 'all', occasion: 'all', layer: 'na' })) }))
vi.mock('@/utils/image-compress', () => ({ compressImageFile: vi.fn(async (f) => f) }))
vi.mock('@/api/garments', () => ({ garmentsApi: { create: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/ai', () => ({ aiApi: { getSettings: vi.fn(async () => ({ data: { enabled: false } })), recognize: vi.fn() } }))

const cleanFile = new File(['png'], 'coat-clean.png', { type: 'image/png' })
const DialogStub = {
  name: 'ImageCleanupDialog', props: ['open', 'source'], emits: ['confirm', 'cancel'],
  setup(_, { emit }) {
    return { confirm: () => emit('confirm', cleanFile), cancel: () => emit('cancel') }
  },
  template: `<span class="stub-source" :data-source="typeof source === 'string' ? source : (source && source.name ? source.name : '')"></span>
    <div v-if="open" class="stub-clean-dialog">
      <button class="stub-clean-confirm" @click="confirm">confirm</button>
      <button class="stub-clean-cancel" @click="cancel">cancel</button>
    </div>`,
}
const sourceOf = (w) => w.find('.stub-source').attributes('data-source')

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(URL, 'createObjectURL').mockImplementation((f) => `blob:preview/${f?.name || 'file'}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  compressImageFile.mockImplementation(async (f) => f)
  garmentsApi.create.mockResolvedValue({})
  garmentsApi.update.mockResolvedValue({})
})

it('新选图点清理并确认：image 换成清理后的 PNG，保存提交 PNG 且不再压缩', async () => {
  const w = mount(GarmentForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['jpg'], 'coat.jpg', { type: 'image/jpeg' })], configurable: true })
  await input.trigger('change'); await flushPromises()
  expect(compressImageFile).toHaveBeenCalledTimes(1)
  await w.find('.cleanup-btn').trigger('click')
  expect(w.find('.stub-clean-dialog').exists()).toBe(true)
  expect(sourceOf(w)).toBe('coat.jpg')
  await w.find('.stub-clean-confirm').trigger('click')
  expect(w.find('.stub-clean-dialog').exists()).toBe(false)
  expect(sourceOf(w)).toBe('')
  expect(w.find('.preview').attributes('style')).toContain('blob:preview/coat-clean.png')
  expect(compressImageFile).toHaveBeenCalledTimes(1) // 清理后的 PNG 没再压缩
  await w.find('form').trigger('submit.prevent'); await flushPromises()
  const fd = garmentsApi.create.mock.calls[0][0]
  const sent = fd.get('image')
  expect(sent.type).toBe('image/png')
  expect(sent.name).toBe('coat-clean.png')
})

it('编辑已有衣物：清理入口以当前图片 URL 打开，保存走 PUT 替换图片', async () => {
  const w = mount(GarmentForm, {
    props: { garment: { id: 7, name: '旧衣', slot: 'top', color: 'black', season: 'all', occasion: 'all', layer: 'na', image_url: '/uploads/old.png' } },
    global: { stubs: { ImageCleanupDialog: DialogStub } },
  })
  await flushPromises()
  await w.find('.cleanup-btn').trigger('click')
  expect(w.find('.stub-clean-dialog').exists()).toBe(true)
  expect(sourceOf(w)).toContain('/uploads/old.png')
  await w.find('.stub-clean-confirm').trigger('click')
  expect(w.find('.preview').attributes('style')).toContain('blob:preview/coat-clean.png')
  await w.find('form').trigger('submit.prevent'); await flushPromises()
  expect(garmentsApi.update).toHaveBeenCalledTimes(1)
  expect(garmentsApi.update.mock.calls[0][0]).toBe(7)
  expect(garmentsApi.update.mock.calls[0][1].get('image').name).toBe('coat-clean.png')
})

it('压缩在途确认清理：在途压缩结果不得覆盖清理后的 PNG', async () => {
  let resolveCompress
  compressImageFile.mockImplementation(() => new Promise((res) => { resolveCompress = res }))
  const w = mount(GarmentForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['jpg'], 'coat.jpg', { type: 'image/jpeg' })], configurable: true })
  await input.trigger('change')
  expect(compressImageFile).toHaveBeenCalledTimes(1)

  await w.find('.cleanup-btn').trigger('click')
  expect(sourceOf(w)).toBe('blob:preview/coat.jpg')
  await w.find('.stub-clean-confirm').trigger('click')
  // 清理确认之后，旧选图的压缩才迟迟返回
  resolveCompress(new File(['jpg'], 'coat-compressed.jpg', { type: 'image/jpeg' }))
  await flushPromises()

  await w.find('form').trigger('submit.prevent'); await flushPromises()
  const sent = garmentsApi.create.mock.calls[0][0].get('image')
  expect(sent.name).toBe('coat-clean.png')
  expect(sent.type).toBe('image/png')
  expect(w.find('.preview').attributes('style')).toContain('blob:preview/coat-clean.png')
})

it('取消清理：关闭对话框并清空 source', async () => {
  const w = mount(GarmentForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['jpg'], 'coat.jpg', { type: 'image/jpeg' })], configurable: true })
  await input.trigger('change'); await flushPromises()
  await w.find('.cleanup-btn').trigger('click')
  expect(w.find('.stub-clean-dialog').exists()).toBe(true)
  await w.find('.stub-clean-cancel').trigger('click')
  expect(w.find('.stub-clean-dialog').exists()).toBe(false)
  expect(sourceOf(w)).toBe('')
})
