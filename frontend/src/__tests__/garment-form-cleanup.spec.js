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
  setup(_, { emit }) { return { confirm: () => emit('confirm', cleanFile) } },
  template: '<button class="stub-clean-confirm" @click="confirm">confirm</button>',
}

beforeEach(() => { vi.clearAllMocks(); garmentsApi.create.mockResolvedValue({}); garmentsApi.update.mockResolvedValue({}) })

it('新选图点清理并确认：image 换成清理后的 PNG，保存提交 PNG 且不再压缩', async () => {
  const w = mount(GarmentForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['jpg'], 'coat.jpg', { type: 'image/jpeg' })], configurable: true })
  await input.trigger('change'); await flushPromises()
  expect(compressImageFile).toHaveBeenCalledTimes(1)
  await w.find('.cleanup-btn').trigger('click')
  await w.find('.stub-clean-confirm').trigger('click')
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
  await w.find('.stub-clean-confirm').trigger('click')
  await w.find('form').trigger('submit.prevent'); await flushPromises()
  expect(garmentsApi.update).toHaveBeenCalledTimes(1)
  expect(garmentsApi.update.mock.calls[0][0]).toBe(7)
  expect(garmentsApi.update.mock.calls[0][1].get('image').name).toBe('coat-clean.png')
})
