import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import LookPreviewCard from '@/components/LookPreviewCard.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })

const board = {
  top: [g(1, '打底衫'), g(2, '外套')],
  bottom: [g(3, '西裤')],
  shoes: [],
  accessory: [g(4, '手表')],
}

describe('LookPreviewCard 整套预览卡', () => {
  it('按部位拼贴显示最外层衣物，并标出多层的层数', () => {
    const wrapper = mount(LookPreviewCard, { props: { board } })
    const cells = wrapper.findAll('.look-cell')
    expect(cells).toHaveLength(4)
    expect(cells[0].find('img').attributes('alt')).toBe('外套')
    expect(cells[0].find('.cell-layers').text()).toBe('×2 层')
    expect(cells[1].find('img').attributes('alt')).toBe('西裤')
    expect(cells[2].classes()).toContain('empty')
    expect(cells[2].text()).toContain('鞋履')
    expect(cells[3].find('img').attributes('alt')).toBe('手表')
  })

  it('胶囊显示整套总件数，点击触发 expand-all', async () => {
    const wrapper = mount(LookPreviewCard, { props: { board } })
    const pill = wrapper.find('.look-pill')
    expect(pill.text()).toBe('展开 4 件')
    await pill.trigger('click')
    expect(wrapper.emitted('expand-all')).toHaveLength(1)
  })

  it('空搭配不显示展开按钮，并给出引导文案', () => {
    const empty = { top: [], bottom: [], shoes: [], accessory: [] }
    const wrapper = mount(LookPreviewCard, { props: { board: empty } })
    expect(wrapper.find('.look-pill').exists()).toBe(false)
    expect(wrapper.find('.look-empty').text()).toContain('还没有衣物')
    expect(wrapper.findAll('.look-cell.empty')).toHaveLength(4)
  })
})