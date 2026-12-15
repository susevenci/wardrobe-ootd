<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const account = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(account.value, password.value)
    router.push(route.query.redirect || { name: 'wardrobe' })
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-wrap">
    <form class="auth-card" @submit.prevent="submit">
      <h1>欢迎回来</h1>
      <p class="sub">登录后继续打理你的衣柜</p>

      <label>用户名或邮箱
        <input v-model="account" type="text" autocomplete="username" placeholder="请输入账号" required>
      </label>
      <label>密码
        <input v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" required>
      </label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="submit" type="submit" :disabled="loading">{{ loading ? '登录中…' : '登录' }}</button>
      <p class="footer">还没有账号？<router-link to="/register">立即注册</router-link></p>
      <p class="hint">演示账号：demo / demo1234</p>
    </form>
  </div>
</template>

<style scoped>
.auth-wrap { display: grid; place-items: center; min-height: 60vh; }
.auth-card {
  width: 100%; max-width: 400px; background: var(--surface);
  border: 1px solid var(--line); border-radius: 20px; padding: 36px;
  box-shadow: 0 12px 36px rgba(60, 40, 25, 0.06);
}
h1 { font-size: 26px; margin: 0 0 6px; }
.sub { color: var(--muted); margin: 0 0 24px; font-size: 14px; }
label { display: block; font-size: 14px; font-weight: 600; margin-bottom: 16px; }
input {
  display: block; width: 100%; margin-top: 8px; padding: 12px 14px;
  border: 1px solid var(--line); border-radius: 10px; font-size: 14px; background: #fff;
}
input:focus { outline: none; border-color: var(--brand); }
.error { color: #c0392b; font-size: 13px; margin: 0 0 12px; }
.submit {
  width: 100%; border: 0; background: var(--brand); color: #fff;
  padding: 13px; border-radius: 10px; font-weight: 600; font-size: 15px;
}
.submit:disabled { opacity: 0.6; }
.footer { text-align: center; font-size: 14px; color: var(--muted); margin: 18px 0 0; }
.footer a { color: var(--brand); font-weight: 600; }
.hint { text-align: center; font-size: 12px; color: var(--muted); margin: 12px 0 0; }
</style>
