<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AuthShell from '@/components/AuthShell.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import vintageIron from '@/assets/illustrations/vintage-iron.svg'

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
  <AuthShell
    eyebrow="WARDROBE ATELIER"
    title="欢迎回来"
    subtitle="登录后继续打理你的衣柜"
    quote="衣橱不是仓库，是你每天的风格手账。"
    :illustration="vintageIron"
    illustration-alt="复古熨斗正在熨烫衣物"
  >
    <form class="auth-form" @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="login-account">用户名或邮箱</label>
        <div class="field-with-icon">
          <BaseIcon name="user" size="18px" />
          <input
            id="login-account"
            v-model="account"
            type="text"
            autocomplete="username"
            placeholder="请输入账号"
            required
          />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="login-password">密码</label>
        <div class="field-with-icon">
          <BaseIcon name="lock" size="18px" />
          <input
            id="login-password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
            required
          />
        </div>
      </div>

      <p v-if="error" class="notice is-error form-error">
        <BaseIcon name="warning" size="16px" />
        <span>{{ error }}</span>
      </p>

      <button class="btn btn-lg btn-block submit-btn" type="submit" :disabled="loading">
        <BaseIcon v-if="loading" name="refresh" size="18px" class="spin" />
        <span>{{ loading ? '登录中…' : '登录' }}</span>
        <BaseIcon v-if="!loading" name="arrow-right" size="18px" />
      </button>

      <p class="form-footer">
        还没有账号？<router-link to="/register">立即注册</router-link>
      </p>
      <p class="demo-note">
        <BaseIcon name="help" size="14px" />
        <span>演示账号：demo / demo1234</span>
      </p>
    </form>
  </AuthShell>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.submit-btn {
  margin-top: 8px;
}

.form-error {
  margin-top: -4px;
}

.form-footer {
  text-align: center;
  font-size: 14px;
  color: var(--muted);
  margin-top: 6px;
}

.form-footer a {
  color: var(--brand);
  font-weight: 600;
}

.demo-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 4px;
  padding: 10px 14px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--surface-2);
  font-size: 12px;
  color: var(--muted);
}
</style>