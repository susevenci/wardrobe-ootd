import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../App.vue'

vi.mock('vue-router', async () => {
  const actual = await vi.importActual('vue-router')
  return {
    ...actual,
    useRouter: () => ({ push: vi.fn() }),
    useRoute: () => ({ name: 'home', fullPath: '/' }),
    RouterLink: { template: '<a><slot /></a>' },
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ isLoggedIn: false, logout: vi.fn() }),
}))

describe('App', () => {
  it('渲染品牌与基础导航', () => {
    const wrapper = mount(App, {
      global: {
        stubs: {
          'router-link': { template: '<a><slot /></a>' },
          'router-view': true,
        },
      },
    })
    expect(wrapper.text()).toContain('衣柜搭配')
    expect(wrapper.text()).toContain('登录')
  })

  it('渲染衣架品牌图标与英文副标', () => {
    const wrapper = mount(App, {
      global: {
        stubs: {
          'router-link': { template: '<a><slot /></a>' },
          'router-view': true,
        },
      },
    })
    expect(wrapper.find('.app-icon').exists()).toBe(true)
    expect(wrapper.text()).toContain('WARDROBE ATELIER')
  })
})
