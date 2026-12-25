import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import GarmentCard from '@/components/GarmentCard.vue'

const garment = {
  id: 1,
  name: '米色针织开衫',
  slot: 'top',
  color: 'beige',
  season: 'spring',
  occasion: 'casual',
  image_url: '/uploads/cardigan.png',
}

describe('GarmentCard', () => {
  it('渲染部位徽标与图标化编辑/删除按钮', () => {
    const w = mount(GarmentCard, { props: { garment } })
    expect(w.find('.card').exists()).toBe(true)
    expect(w.find('.slot').text()).toBe('上装')

    const edit = w.find('button[aria-label^="编辑"]')
    const remove = w.find('button[aria-label^="删除"]')
    expect(edit.exists()).toBe(true)
    expect(remove.exists()).toBe(true)
    expect(edit.find('.app-icon').exists()).toBe(true)
    expect(remove.find('.app-icon').exists()).toBe(true)
  })

  it('可点选模式下触发 toggle 并展示选中徽标', async () => {
    const w = mount(GarmentCard, {
      props: { garment, selectable: true, selected: false },
    })
    await w.find('.card').trigger('click')
    expect(w.emitted('toggle')?.[0][0]).toEqual(garment)

    await w.setProps({ selected: true })
    expect(w.find('.check.on').exists()).toBe(true)
    expect(w.find('.check.on .app-icon').exists()).toBe(true)
  })
})
