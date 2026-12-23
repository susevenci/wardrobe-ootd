import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import HomeView from '@/views/HomeView.vue'

const push = vi.fn()

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isLoggedIn: false }),
}))

describe('HomeView', () => {
  beforeEach(() => push.mockClear())

  it('渲染 Hero、三步功能卡与 Lottie 场景，CTA 引导未登录用户去登录', async () => {
    const w = mount(HomeView)
    expect(w.text()).toContain('衣服很多')
    expect(w.text()).toContain('开始整理衣柜')
    expect(w.find('#how-it-works').exists()).toBe(true)
    expect(w.findAll('.feature-card')).toHaveLength(3)
    expect(w.find('.hero-lottie').exists()).toBe(true)

    const cta = w.findAll('button').find((b) => b.text().includes('开始整理衣柜'))
    await cta.trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'login' })
  })
})
