import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import GarmentBatchForm from '@/components/GarmentBatchForm.vue'
import { garmentsApi } from '@/api/garments'
import { aiApi } from '@/api/ai'
import { compressImageFile } from '@/utils/image-compress'
import { estimateGarment } from '@/utils/garment-estimate'

vi.mock('@/utils/garment-estimate', () => ({
  estimateGarment: vi.fn(async (f) => ({
    name: '估算-' + f.name,
    slot: 'top',
    slotConfident: false,
    color: 'black',
    season: 'all',
    occasion: 'all',
    layer: 'na',
  })),
}))

vi.mock('@/utils/image-compress', () => ({
  compressImageFile: vi.fn(async (f) => f),
}))

vi.mock('@/api/garments', () => ({
  garmentsApi: { create: vi.fn(), update: vi.fn(), list: vi.fn(), remove: vi.fn() },
}))

vi.mock('@/api/ai', () => ({
  aiApi: { getSettings: vi.fn(), recognize: vi.fn() },
}))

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

const pickFiles = async (wrapper, files) => {
  const input = wrapper.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  await input.trigger('change')
  await flushPromises()
}

const findButton = (wrapper, text) => wrapper.findAll('button').find((b) => b.text().includes(text))

describe('GarmentBatchForm 批量添加审核台', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(URL, 'createObjectURL').mockImplementation((f) => `blob:preview/${f?.name || 'file'}`)
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    compressImageFile.mockImplementation(async (f) => f)
    estimateGarment.mockImplementation(async (f) => ({
      name: '估算-' + f.name,
      slot: 'top',
      slotConfident: false,
      color: 'black',
      season: 'all',
      occasion: 'all',
      layer: 'na',
    }))
    garmentsApi.create.mockResolvedValue({ code: 0 })
    aiApi.getSettings.mockResolvedValue({ data: { enabled: false } })
  })

  it('选择多张图片生成待审核行，自动填入估算标签并忽略非图片', async () => {
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()

    await pickFiles(wrapper, [
      new File(['a'], '裤子.png', { type: 'image/png' }),
      new File(['b'], '外套.jpg', { type: 'image/jpeg' }),
      new File(['c'], '说明.txt', { type: 'text/plain' }),
    ])

    const rows = wrapper.findAll('.batch-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].find('input[type="text"]').element.value).toBe('估算-裤子.png')
    expect(rows[0].find('[data-field="color"]').element.value).toBe('black')
    expect(rows[0].text()).toContain('待确认')
    expect(rows[1].find('input[type="text"]').element.value).toBe('估算-外套.jpg')
  })

  it('统一设置一键写回所有行', async () => {
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()
    await pickFiles(wrapper, [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
    ])

    await wrapper.find('[data-bulk="slot"]').setValue('bottom')
    await wrapper.find('[data-bulk="season"]').setValue('winter')
    await findButton(wrapper, '应用到全部').trigger('click')

    for (const row of wrapper.findAll('.batch-row')) {
      expect(row.find('[data-field="slot"]').element.value).toBe('bottom')
      expect(row.find('[data-field="season"]').element.value).toBe('winter')
    }
  })

  it('全部保存逐件提交，成功后 emit saved', async () => {
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()
    await pickFiles(wrapper, [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
    ])

    await findButton(wrapper, '全部保存').trigger('click')
    await flushPromises()

    expect(garmentsApi.create).toHaveBeenCalledTimes(2)
    const fd = garmentsApi.create.mock.calls[0][0]
    expect(fd).toBeInstanceOf(FormData)
    expect(fd.get('name')).toBe('估算-a.png')
    expect(fd.get('slot')).toBe('top')
    expect(fd.get('image')).toBeInstanceOf(File)
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('单件保存失败保留该行并显示错误，重试只提交失败项', async () => {
    garmentsApi.create
      .mockRejectedValueOnce(new Error('网络错误'))
      .mockResolvedValue({ code: 0 })
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()
    await pickFiles(wrapper, [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
    ])

    await findButton(wrapper, '全部保存').trigger('click')
    await flushPromises()

    expect(garmentsApi.create).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('saved')).toBeUndefined()
    expect(wrapper.text()).toContain('保存失败：网络错误')

    const retryBtn = findButton(wrapper, '重试失败项')
    expect(retryBtn).toBeTruthy()
    await retryBtn.trigger('click')
    await flushPromises()

    expect(garmentsApi.create).toHaveBeenCalledTimes(3)
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('AI 识别未返回时先保存，迟到结果不覆盖已保存行', async () => {
    aiApi.getSettings.mockResolvedValue({ data: { enabled: true } })
    let resolveRecognize
    aiApi.recognize.mockImplementation(() => new Promise((res) => { resolveRecognize = res }))
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()
    await pickFiles(wrapper, [new File(['a'], 'a.png', { type: 'image/png' })])
    expect(wrapper.find('.batch-row').text()).toContain('AI 识别中')

    await findButton(wrapper, '全部保存').trigger('click')
    await flushPromises()
    expect(garmentsApi.create).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('saved')).toHaveLength(1)

    resolveRecognize({ data: { name: 'AI名称', slot: 'bottom', color: 'red', season: 'winter', occasion: 'work', layer: 'outer' } })
    await flushPromises()
    const row = wrapper.find('.batch-row')
    expect(row.text()).toContain('已保存')
    expect(row.find('input[type="text"]').element.value).toBe('估算-a.png')
    expect(row.find('[data-field="slot"]').element.value).toBe('top')
  })

  it('AI 已配置时显示开关并对新行调用识别覆盖估算值', async () => {
    aiApi.getSettings.mockResolvedValue({ data: { enabled: true } })
    aiApi.recognize.mockResolvedValue({
      data: { name: '黑色毛领外套', slot: 'top', color: 'black', season: 'winter', occasion: 'casual', layer: 'outer' },
    })
    const wrapper = mount(GarmentBatchForm)
    await flushPromises()
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)

    await pickFiles(wrapper, [new File(['a'], 'a.png', { type: 'image/png' })])

    expect(aiApi.recognize).toHaveBeenCalledTimes(1)
    const row = wrapper.find('.batch-row')
    expect(row.find('input[type="text"]').element.value).toBe('黑色毛领外套')
    expect(row.find('[data-field="season"]').element.value).toBe('winter')
    expect(row.text()).toContain('AI 识别')
  })

  it('行内清理：等待估算后用清理后的 PNG 替换 row.file，保存提交 PNG 且标签不变', async () => {
    const w = mount(GarmentBatchForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
    await flushPromises()
    await pickFiles(w, [new File(['a'], '裤子.png', { type: 'image/png' })])
    const nameBefore = w.find('.batch-row input[type="text"]').element.value
    await w.find('.row-clean-btn').trigger('click')
    expect(w.find('.stub-clean-dialog').exists()).toBe(true)
    expect(sourceOf(w)).toBe('裤子.png')
    await w.find('.stub-clean-confirm').trigger('click')
    expect(w.find('.stub-clean-dialog').exists()).toBe(false)
    expect(sourceOf(w)).toBe('')
    expect(w.find('.thumb-img').attributes('src')).toBe('blob:preview/coat-clean.png')
    expect(w.find('.batch-row input[type="text"]').element.value).toBe(nameBefore)
    await findButton(w, '全部保存').trigger('click'); await flushPromises()
    const sent = garmentsApi.create.mock.calls[0][0].get('image')
    expect(sent.type).toBe('image/png')
    expect(sent.name).toBe('coat-clean.png')
    expect(compressImageFile).toHaveBeenCalledTimes(1)
  })

  it('等待估算期间行被移除：不打开幽灵对话框，也不新增预览 URL', async () => {
    let resolveEstimate
    estimateGarment.mockImplementation(() => new Promise((res) => { resolveEstimate = res }))
    const w = mount(GarmentBatchForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
    await flushPromises()
    await pickFiles(w, [new File(['a'], '裤子.png', { type: 'image/png' })])
    expect(w.find('.batch-row').exists()).toBe(true)

    await w.find('.row-clean-btn').trigger('click')
    expect(w.find('.stub-clean-dialog').exists()).toBe(false)
    await w.find('.remove-btn').trigger('click')
    expect(w.find('.batch-row').exists()).toBe(false)

    const createCalls = URL.createObjectURL.mock.calls.length
    resolveEstimate({ name: '估算-裤子.png', slot: 'top', slotConfident: false, color: 'black', season: 'all', occasion: 'all', layer: 'na' })
    await flushPromises()

    expect(w.find('.stub-clean-dialog').exists()).toBe(false)
    expect(sourceOf(w)).toBe('')
    expect(URL.createObjectURL).toHaveBeenCalledTimes(createCalls)
  })
})