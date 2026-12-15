import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

vi.mock('@/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}))

vi.mock('@/api/http', () => ({
  getToken: () => localStorage.getItem('wardrobe_token'),
  setToken: (t) => localStorage.setItem('wardrobe_token', t),
  clearToken: () => localStorage.removeItem('wardrobe_token'),
  default: {},
}))

import { authApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

describe('auth store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('login 成功后保存 token 与 user，isLoggedIn 为 true', async () => {
    authApi.login.mockResolvedValue({ data: { token: 't-123', user: { id: 1, username: 'u' } } })
    const store = useAuthStore()
    expect(store.isLoggedIn).toBe(false)

    await store.login('u', 'pw')

    expect(store.token).toBe('t-123')
    expect(store.user.username).toBe('u')
    expect(store.isLoggedIn).toBe(true)
    expect(localStorage.getItem('wardrobe_token')).toBe('t-123')
  })

  it('logout 清除 token 与 user', async () => {
    authApi.login.mockResolvedValue({ data: { token: 't', user: { id: 1 } } })
    const store = useAuthStore()
    await store.login('u', 'pw')
    store.logout()
    expect(store.token).toBeNull()
    expect(store.user).toBeNull()
    expect(store.isLoggedIn).toBe(false)
    expect(localStorage.getItem('wardrobe_token')).toBeNull()
  })

  it('login 失败时抛出错误且不改动状态', async () => {
    authApi.login.mockRejectedValue(new Error('账号或密码错误'))
    const store = useAuthStore()
    await expect(store.login('u', 'bad')).rejects.toThrow('账号或密码错误')
    expect(store.isLoggedIn).toBe(false)
  })

  it('register 会注册并自动登录', async () => {
    authApi.register.mockResolvedValue({ code: 0 })
    authApi.login.mockResolvedValue({ data: { token: 'reg', user: { id: 2, username: 'new' } } })
    const store = useAuthStore()
    const data = await store.register({ username: 'new', email: 'n@x.com', password: 'pw' })
    expect(authApi.register).toHaveBeenCalledWith({ username: 'new', email: 'n@x.com', password: 'pw' })
    expect(data.token).toBe('reg')
    expect(store.isLoggedIn).toBe(true)
  })
})
