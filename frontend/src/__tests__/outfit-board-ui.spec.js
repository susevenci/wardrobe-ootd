import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OutfitBoard from '@/components/OutfitBoard.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = {
  top: [g(1, '打底衫'), g(2, '毛衣'), g(3, '外套')],
  bottom: [g(4, '西裤')],
  shoes: [],
  accessory: [],
}

function mountBoard() {
  return mount(OutfitBoard, {
    props: { board },
    global: { stubs: { teleport: true } },
  })
}

describe('OutfitBoard 编排', () => {
  it('渲染整套预览卡和四个部位卡组', () => {
    const wrapper = mountBoard()
    expect(wrapper.find('.look-card').exists()).toBe(true)
    expect(wrapper.findAll('.deck')).toHaveLength(4)
    expect(wrapper.find('.look-pill').text()).toBe('展开 4 件')
  })

  it('部位卡组的调序/移除事件带上前缀 slot 向外冒泡', async () => {
    const wrapper = mountBoard()
    await wrapper.findAll('.deck-pill')[0].trigger('click')
    const slides = wrapper.findAll('.slide-card')
    await slides[1].find('.slide-btn.inner').trigger('click')
    await slides[1].find('.slide-btn.remove').trigger('click')
    expect(wrapper.emitted('move')).toEqual([['top', 1, 0]])
    expect(wrapper.emitted('remove')).toEqual([['top', 2]])
  })

  it('点整套预览卡“展开 N 件”打开弹层，关闭后收起', async () => {
    const wrapper = mountBoard()
    await wrapper.find('.look-pill').trigger('click')
    expect(wrapper.find('.ov-dialog').exists()).toBe(true)
    expect(wrapper.find('.ov-title').text()).toBe('整套搭配 · 4 件')
    expect(wrapper.findAll('.ov-card')).toHaveLength(4)
    await wrapper.find('.ov-close').trigger('click')
    expect(wrapper.find('.ov-dialog').exists()).toBe(false)
  })
})