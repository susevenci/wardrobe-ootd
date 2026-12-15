<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const form = ref({ username: '', email: '', password: '', confirm: '' })
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  if (form.value.password !== form.value.confirm) {
    error.value = '两次输入的密码不一致'
    return
  }
  loading.value = true
  try {
    await auth.register({
      username: form.value.username,
      email: form.value.email,
      password: form.value.password,
    })
    router.push({ name: 'wardrobe' })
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
      <h1>创建账号</h1>
      <p class="sub">开始建立属于你的数字衣柜</p>

      <label>用户名
        <input v-model="form.username" type="text" autocomplete="username" placeholder="3-20 个字符" required>
      </label>
      <label>邮箱
        <input v-model="form.email" type="email" autocomplete="email" placeholder="you@example.com" required>
      </label>
      <label>密码
        <input v-model="form.password" type="password" autocomplete="new-password" placeholder="至少 6 位" required minlength="6">
      </label>
      <label>确认密码
        <input v-model="form.confirm" type="password" autocomplete="new-password" placeholder="再输入一次" required>
      </label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="submit" type="submit" :disabled="loading">{{ loading ? '注册中…' : '注册并登录' }}</button>
      <p class="footer">已有账号？<router-link to="/login">去登录</router-link></p>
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
label { display: block; font-size: 14px; font-weight: 600; margin-bottom: 14px; }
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
</style>
