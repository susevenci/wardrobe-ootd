import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth'
import { getToken, setToken, clearToken } from '@/api/http'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(getToken())
  const user = ref(null)

  const isLoggedIn = computed(() => !!token.value)

  async function login(account, password) {
    const res = await authApi.login({ account, password })
    token.value = res.data.token
    user.value = res.data.user
    setToken(res.data.token)
    return res.data
  }

  async function register(data) {
    await authApi.register(data)
    return login(data.username, data.password)
  }

  async function fetchMe() {
    if (!token.value) return null
    const res = await authApi.me()
    user.value = res.data
    return res.data
  }

  function logout() {
    token.value = null
    user.value = null
    clearToken()
  }

  return { token, user, isLoggedIn, login, register, fetchMe, logout }
})
