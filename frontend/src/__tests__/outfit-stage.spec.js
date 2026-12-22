import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import OutfitStage from '@/components/OutfitStage.vue'
import { autoLayoutForSlot } from '@/utils/outfit-layout'

vi.mock('@/utils/outfit-compose', () => ({ composeOutfit: vi.fn(async () => ({ canvas: { toBlob: (cb) => cb(null) } })) }))

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = { top: [g(1, '内搭'), g(2, '外套')], bottom: [g(3, '西裤')], shoes: [], accessory: [] }
const effOuterTop = autoLayoutForSlot('top', 1, 2)

describe('OutfitStage 自由搭配画布', () => {
  it('渲染同部位全部衣物（两件上装两个 .stage-item）', () => {
    const w = mount(OutfitStage, { props: { board } })
    expect(w.findAll('.stage-item')).toHaveLength(3)
    expect(w.findAll('.stage-item img').map((i) => i.attributes('alt'))).toEqual(['内搭', '外套', '西裤'])
  })

  it('空搭配显示引导文案且不显示工具按钮', () => {
    const w = mount(OutfitStage, { props: { board: { top: [], bottom: [], shoes: [], accessory: [] } } })
    expect(w.find('.stage-empty').text()).toContain('还没有衣物')
    expect(w.find('.stage-download').exists()).toBe(false)
  })

  it('点击衣物选中、显示工具条；翻转/缩放/重置/删除发出正确事件', async () => {
    const w = mount(OutfitStage, { props: { board, selectedId: 2 } })
    expect(w.find('.stage-toolbar').exists()).toBe(true)
    expect(w.findAll('.stage-item.is-selected')).toHaveLength(1)
    await w.find('.act-flip').trigger('click')
    expect(w.emitted('update-layout')[0]).toEqual(['top', 2, { ...effOuterTop, flipH: true }])
    await w.find('.act-zoom-in').trigger('click')
    expect(w.emitted('update-layout')[1][2].scale).toBeCloseTo(effOuterTop.scale * 1.1, 6)
    await w.find('.act-inner').trigger('click')
    expect(w.emitted('move')[0]).toEqual(['top', 1, 0])
    await w.find('.act-reset').trigger('click')
    expect(w.emitted('reset-layout')[0]).toEqual(['top', 2])
    await w.find('.act-delete').trigger('click')
    expect(w.emitted('remove')[0]).toEqual(['top', 2])
  })

  it('重置全部/下载/展开入口可用，键盘 Delete 与方向键工作', async () => {
    const w = mount(OutfitStage, { props: { board, selectedId: 1 } })
    await w.find('.stage-reset-all').trigger('click')
    expect(w.emitted('reset-all-layout')).toHaveLength(1)
    await w.find('.stage-expand').trigger('click')
    expect(w.emitted('expand-all')).toHaveLength(1)
    await w.find('.stage-download').trigger('click')
    await flushPromises()
    await w.find('.stage').trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update-layout')[0][2].x).toBeCloseTo(autoLayoutForSlot('top', 0, 2).x + 4, 6)
    await w.find('.stage').trigger('keydown', { key: 'Delete' })
    expect(w.emitted('remove')[0]).toEqual(['top', 1])
  })

  it('点击 .stage-item 发出 update:selectedId', async () => {
    const w = mount(OutfitStage, { props: { board } })
    await w.findAll('.stage-item')[1].trigger('click')
    expect(w.emitted('update:selectedId')[0]).toEqual([2])
  })

  it('缩小按钮按 0.9 倍缩放', async () => {
    const w = mount(OutfitStage, { props: { board, selectedId: 2 } })
    await w.find('.act-zoom-out').trigger('click')
    expect(w.emitted('update-layout')[0][2].scale).toBeCloseTo(effOuterTop.scale * 0.9, 6)
  })
})
