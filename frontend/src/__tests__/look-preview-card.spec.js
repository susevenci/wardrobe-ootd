import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import LookPreviewCard from '@/components/LookPreviewCard.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })

const board = {
  top: [g(1, '打底衫'), g(2, '外套')],
  bottom: [g(3, '西裤')],
  shoes: [],
  accessory: [g(4, '手表')],
}

const OutfitLookCanvasStub = {
  name: 'OutfitLookCanvas',
  props: ['board', 'width', 'height'],
  template: '<div class="look-canvas-stub" />',
  methods: { toBlob: async () => null },
}

const mountCard = (props = {}) =>
  mount(LookPreviewCard, {
    props: { board, ...props },
    global: { stubs: { OutfitLookCanvas: OutfitLookCanvasStub } },
  })

describe('LookPreviewCard 整套预览卡', () => {
  it('顶部渲染整套合成图组件并显示多层部位徽标', () => {
    const wrapper = mountCard()
    expect(wrapper.find('.look-canvas-stub').exists()).toBe(true)
    const badges = wrapper.findAll('.layer-badge')
    expect(badges).toHaveLength(1)
    expect(badges[0].text()).toContain('上装 ×2 层')
  })

  it('胶囊显示整套总件数，点击触发 expand-all', async () => {
    const wrapper = mountCard()
    const pill = wrapper.find('.look-pill')
    expect(pill.text()).toBe('展开 4 件')
    await pill.trigger('click')
    expect(wrapper.emitted('expand-all')).toHaveLength(1)
  })

  it('下载整套图在拿不到 blob 时不报错', async () => {
    const wrapper = mountCard()
    const btn = wrapper.find('.look-download')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    await flushPromises()
    expect(document.querySelector('a[download]')).toBeNull()
  })

  it('空搭配不显示展开与下载按钮，并给出引导文案', () => {
    const empty = { top: [], bottom: [], shoes: [], accessory: [] }
    const wrapper = mountCard({ board: empty })
    expect(wrapper.find('.look-empty').text()).toContain('还没有衣物')
    expect(wrapper.find('.look-pill').exists()).toBe(false)
    expect(wrapper.find('.look-download').exists()).toBe(false)
    expect(wrapper.find('.look-canvas-stub').exists()).toBe(false)
  })
})