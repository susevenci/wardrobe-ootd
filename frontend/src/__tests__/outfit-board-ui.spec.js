import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OutfitBoard from '@/components/OutfitBoard.vue'
import OutfitStage from '@/components/OutfitStage.vue'
import CardDeck from '@/components/CardDeck.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = { top: [g(1, '打底衫'), g(2, '毛衣'), g(3, '外套')], bottom: [g(4, '西裤')], shoes: [], accessory: [] }
const mountBoard = () => mount(OutfitBoard, { props: { board }, global: { stubs: { teleport: true } } })

describe('OutfitBoard 编排', () => {
  it('渲染 OutfitStage 画布和四个部位卡组；画布列出全部 4 件', () => {
    const w = mountBoard()
    expect(w.find('.stage').exists()).toBe(true)
    expect(w.findAll('.stage-item')).toHaveLength(4)
    expect(w.findAll('.deck')).toHaveLength(4)
  })

  it('画布事件带 slot 前缀冒泡到 OutfitBoard；卡组调序/移除保持原参数', async () => {
    const w = mountBoard()
    const stage = w.findComponent(OutfitStage)
    stage.vm.$emit('update-layout', 'top', 3, { x: 10, y: 20, scale: 1, flipH: true })
    stage.vm.$emit('reset-layout', 'top', 3)
    stage.vm.$emit('reset-all-layout')
    await w.vm.$nextTick()
    expect(w.emitted('update-layout')[0]).toEqual(['top', 3, { x: 10, y: 20, scale: 1, flipH: true }])
    expect(w.emitted('reset-layout')[0]).toEqual(['top', 3])
    expect(w.emitted('reset-all-layout')).toHaveLength(1)

    await w.findAll('.deck-pill')[0].trigger('click')
    const slides = w.findAll('.slide-card')
    await slides[1].find('.slide-btn.inner').trigger('click')
    await slides[1].find('.slide-btn.remove').trigger('click')
    expect(w.emitted('move')).toEqual([['top', 1, 0]])
    expect(w.emitted('remove')).toEqual([['top', 2]])
  })

  it('点画布「展开 N 件」打开整套弹层，关闭后收起', async () => {
    const w = mountBoard()
    await w.find('.stage-expand').trigger('click')
    expect(w.find('.ov-dialog').exists()).toBe(true)
    expect(w.find('.ov-title').text()).toBe('整套搭配 · 4 件')
    expect(w.findAll('.ov-card')).toHaveLength(4)
    await w.find('.ov-close').trigger('click')
    expect(w.find('.ov-dialog').exists()).toBe(false)
  })

  it('画布点选后 selectedId 同步到 OutfitStage 与四个 CardDeck', async () => {
    const w = mountBoard()
    w.findComponent(OutfitStage).vm.$emit('update:selectedId', 4)
    await w.vm.$nextTick()
    expect(w.findComponent(OutfitStage).props('selectedId')).toBe(4)
    // R2 中间态：CardDeck 尚未声明 selectedId prop，Vue 将其作为 fallthrough attribute 透传
    for (const deck of w.findAllComponents(CardDeck)) {
      expect(String(deck.props('selectedId') ?? deck.attributes('selected-id'))).toBe('4')
    }
  })

  it('选中衣物被移出 board 后 selectedId 清空为 null', async () => {
    const w = mountBoard()
    w.findComponent(OutfitStage).vm.$emit('update:selectedId', 4)
    await w.vm.$nextTick()
    expect(w.findComponent(OutfitStage).props('selectedId')).toBe(4)

    await w.setProps({ board: { top: [], bottom: [], shoes: [], accessory: [] } })
    expect(w.findComponent(OutfitStage).props('selectedId')).toBe(null)
  })
})
