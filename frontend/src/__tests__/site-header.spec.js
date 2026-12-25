import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import SiteHeader from '@/components/SiteHeader.vue'

const push = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'home', fullPath: '/', path: '/' }),
  useRouter: () => ({ push }),
  RouterLink: { template: '<a><slot /></a>' },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isLoggedIn: false, logout: vi.fn() }),
}))

describe('SiteHeader', () => {
  beforeEach(() => push.mockClear())

  const mountHeader = () =>
    mount(SiteHeader, {
      global: {
        stubs: { 'router-link': { template: '<a><slot /></a>' } },
      },
    })

  it('渲染品牌与菜单按钮，点击后展开移动抽屉', async () => {
    const w = mountHeader()
    expect(w.text()).toContain('衣柜搭配')
    expect(w.text()).toContain('WARDROBE ATELIER')
    const toggle = w.find('.menu-toggle')
    expect(toggle.exists()).toBe(true)
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(w.find('.mobile-nav').exists()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(w.find('.mobile-nav').exists()).toBe(true)
  })

  it('按 Esc 关闭移动抽屉', async () => {
    const w = mountHeader()
    await w.find('.menu-toggle').trigger('click')
    expect(w.find('.mobile-nav').exists()).toBe(true)

    await w.trigger('keydown.esc')
    expect(w.find('.mobile-nav').exists()).toBe(false)
    expect(w.find('.menu-toggle').attributes('aria-expanded')).toBe('false')
  })
})
