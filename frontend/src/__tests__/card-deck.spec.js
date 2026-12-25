import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import CardDeck from '@/components/CardDeck.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg`, color: 'black' })
const three = [g(1, '打底衫'), g(2, '毛衣'), g(3, '外套')]

function mountDeck(items = three, extraProps = {}) {
  return mount(CardDeck, {
    props: { slotKey: 'top', slotLabel: '上装', items, ...extraProps },
  })
}

function fireWheel(el, deltaY) {
  const ev = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })
  el.dispatchEvent(ev)
  return ev
}

describe('CardDeck 部位卡组', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('空部位显示占位提示，没有展开胶囊', () => {
    const wrapper = mountDeck([])
    expect(wrapper.find('.deck-empty').text()).toContain('暂无衣物')
    expect(wrapper.find('.deck-pill').exists()).toBe(false)
  })

  it('收态正面是最外层卡片，后面两张从左侧露边，胶囊写“展开 3”', () => {
    const wrapper = mountDeck()
    const front = wrapper.find('.deck-card.front')
    expect(front.find('img').attributes('alt')).toBe('外套')
    expect(front.find('.deck-layer-badge').text()).toBe('第 3 层 · 外套')
    expect(wrapper.findAll('.deck-card.ghost')).toHaveLength(2)
    expect(wrapper.find('.deck-pill').text()).toBe('展开 3')
  })

  it('点“展开 3”后按 内搭 → 中间层 → 外套 渲染全部卡片，按钮变“收起”', async () => {
    const wrapper = mountDeck()
    await wrapper.find('.deck-pill').trigger('click')
    const slides = wrapper.findAll('.slide-card')
    expect(slides).toHaveLength(3)
    expect(slides.map((s) => s.find('.slide-name').text())).toEqual(['打底衫', '毛衣', '外套'])
    expect(slides.map((s) => s.find('.slide-layer').text())).toEqual([
      '第 1 层 · 内搭', '第 2 层 · 中间层', '第 3 层 · 外套',
    ])
    expect(wrapper.find('.deck-pill').text()).toBe('收起')
  })

  it('展开态点“往里一层 / 往外一层 / 移除”发出正确事件参数，边界按钮禁用', async () => {
    const wrapper = mountDeck()
    await wrapper.find('.deck-pill').trigger('click')
    const slides = wrapper.findAll('.slide-card')
    expect(slides[0].find('.slide-btn.inner').attributes('disabled')).toBeDefined()
    expect(slides[2].find('.slide-btn.outer').attributes('disabled')).toBeDefined()

    await slides[1].find('.slide-btn.inner').trigger('click')
    await slides[1].find('.slide-btn.outer').trigger('click')
    await slides[1].find('.slide-btn.remove').trigger('click')

    expect(wrapper.emitted('move')).toEqual([
      [1, 0],
      [1, 2],
    ])
    expect(wrapper.emitted('remove')).toEqual([[2]])
  })

  it('收态滚轮向下往内翻一层，一次手势只切一张，到边界后放行页面滚动', async () => {
    const wrapper = mountDeck()
    const root = wrapper.find('.deck').element

    let ev = fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(ev.defaultPrevented).toBe(true)
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('毛衣')

    // 冷却期内的同一手势不连翻
    fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('毛衣')

    vi.advanceTimersByTime(300)
    fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('打底衫')

    // 已在最内层，继续向下滚不再拦截
    vi.advanceTimersByTime(300)
    ev = fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(ev.defaultPrevented).toBe(false)
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('打底衫')
  })

  it('展开态滚轮向下朝外套方向切换，到最外层后放行', async () => {
    const wrapper = mountDeck()
    await wrapper.find('.deck-pill').trigger('click')
    const root = wrapper.find('.deck').element

    expect(wrapper.find('.slide-card.is-active .slide-name').text()).toBe('打底衫')

    let ev = fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(ev.defaultPrevented).toBe(true)
    expect(wrapper.find('.slide-card.is-active .slide-name').text()).toBe('毛衣')

    vi.advanceTimersByTime(300)
    fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.slide-card.is-active .slide-name').text()).toBe('外套')

    vi.advanceTimersByTime(300)
    ev = fireWheel(root, 120)
    await wrapper.vm.$nextTick()
    expect(ev.defaultPrevented).toBe(false)
    expect(wrapper.find('.slide-card.is-active .slide-name').text()).toBe('外套')
  })

  it('新加入的衣物追加在末尾时自动成为正面卡片', async () => {
    const wrapper = mountDeck([g(1, '打底衫')])
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('打底衫')
    await wrapper.setProps({ items: [g(1, '打底衫'), g(2, '外套')] })
    expect(wrapper.find('.deck-card.front img').attributes('alt')).toBe('外套')
  })

  it('收起态正面卡片常驻 ×：点击直接移除正面那件且不触发 select', async () => {
    const w = mountDeck()
    const btn = w.find('.deck-card.front .deck-remove')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-label')).toContain('外套')
    await btn.trigger('click')
    expect(w.emitted('remove')).toEqual([[3]])
    expect(w.emitted('select')).toBeUndefined()
  })

  it('selectedId 高亮对应正面卡片；点击正面 emit select', async () => {
    const w = mountDeck(three, { selectedId: 3 })
    expect(w.find('.deck-card.front.is-selected').exists()).toBe(true)
    await w.find('.deck-card.front').trigger('click')
    expect(w.emitted('select')).toEqual([[3]])
  })

  it('展开态点击卡片 emit select，点移除只触发 remove', async () => {
    const w = mountDeck()
    await w.find('.deck-pill').trigger('click')
    const slides = w.findAll('.slide-card')
    await slides[1].trigger('click')
    await slides[1].find('.slide-btn.remove').trigger('click')
    expect(w.emitted('select')).toEqual([[2]])
    expect(w.emitted('remove')).toEqual([[2]])
  })
})