import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import OutfitDeckOverlay from '@/components/OutfitDeckOverlay.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = {
  top: [g(1, '打底衫'), g(2, '外套')],
  bottom: [g(3, '西裤')],
  shoes: [],
  accessory: [],
}

function mountOverlay(open = true) {
  return mount(OutfitDeckOverlay, {
    props: { open, board },
    global: { stubs: { teleport: true } },
  })
}

describe('OutfitDeckOverlay 整套展开弹层', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('关闭时不渲染内容', () => {
    const wrapper = mountOverlay(false)
    expect(wrapper.find('.ov-dialog').exists()).toBe(false)
  })

  it('打开后按 上装内→外 → 下装 的顺序展示整套全部衣服与徽标', () => {
    const wrapper = mountOverlay()
    expect(wrapper.find('.ov-title').text()).toBe('整套搭配 · 3 件')
    const cards = wrapper.findAll('.ov-card')
    expect(cards.map((c) => c.find('.ov-name').text())).toEqual(['打底衫', '外套', '西裤'])
    expect(cards.map((c) => c.find('.ov-badge').text())).toEqual([
      '上装 · 内搭', '上装 · 外套', '下装 · 单层',
    ])
    expect(wrapper.find('.ov-counter').text()).toBe('1 / 3')
  })

  it('滚轮向下切到下一件，Esc 关闭', async () => {
    const wrapper = mountOverlay()
    const track = wrapper.find('.ov-track').element
    track.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.ov-counter').text()).toBe('2 / 3')
    expect(wrapper.find('.ov-card.is-active .ov-name').text()).toBe('外套')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('点关闭按钮与上一件/下一件箭头可用', async () => {
    const wrapper = mountOverlay()
    await wrapper.find('.ov-arrow.next').trigger('click')
    expect(wrapper.find('.ov-counter').text()).toBe('2 / 3')
    await wrapper.find('.ov-arrow.prev').trigger('click')
    expect(wrapper.find('.ov-counter').text()).toBe('1 / 3')
    expect(wrapper.find('.ov-arrow.prev').attributes('disabled')).toBeDefined()
    await wrapper.find('.ov-close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})