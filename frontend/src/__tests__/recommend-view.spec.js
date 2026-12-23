import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import RecommendView from '@/views/RecommendView.vue'
import { recommendApi } from '@/api/recommend'

const push = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  RouterLink: { template: '<a><slot /></a>' },
}))

vi.mock('@/api/recommend', () => ({
  recommendApi: { generate: vi.fn() },
}))

const makeOutfit = (name) => ({
  name,
  season: 'autumn',
  occasion: 'casual',
  items: [
    { garment_id: 1, slot: 'top', sort_order: 0, name: '针织衫', image_url: '/a.png', color: 'beige' },
    { garment_id: 2, slot: 'bottom', sort_order: 0, name: '西裤', image_url: '/b.png', color: 'black' },
  ],
})

describe('RecommendView', () => {
  beforeEach(() => {
    push.mockClear()
    sessionStorage.clear()
    recommendApi.generate.mockResolvedValue({
      data: [makeOutfit('秋日通勤'), makeOutfit('周末咖啡')],
    })
  })

  it('渲染推荐 Look 卡并可载入搭配板微调', async () => {
    const w = mount(RecommendView, {
      global: {
        stubs: {
          'router-link': { template: '<a><slot /></a>' },
          OutfitLookCanvas: { template: '<canvas class="look-canvas-stub" />' },
        },
      },
    })
    await flushPromises()
    expect(w.findAll('.look-card')).toHaveLength(2)
    expect(w.text()).toContain('LOOK 01')

    await w.find('.load-board-btn').trigger('click')
    expect(sessionStorage.getItem('wardrobe_pending_outfit')).toBeTruthy()
    expect(push).toHaveBeenCalledWith({ name: 'outfit', query: { fromRecommend: '1' } })
  })
})
