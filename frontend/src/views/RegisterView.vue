<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AuthShell from '@/components/AuthShell.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import tailorSewing from '@/assets/illustrations/tailor-sewing.svg'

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
  <AuthShell
    eyebrow="WARDROBE ATELIER"
    title="创建账号"
    subtitle="开始建立属于你的数字衣柜"
    quote="衣橱不是仓库，是你每天的风格手账。"
    :illustration="tailorSewing"
    illustration-alt="裁缝正在使用缝纫机"
  >
    <form class="auth-form" @submit.prevent="submit">
      <div class="field">
        <label class="field-label" for="reg-username">用户名</label>
        <div class="field-with-icon">
          <BaseIcon name="user" size="18px" />
          <input
            id="reg-username"
            v-model="form.username"
            type="text"
            autocomplete="username"
            placeholder="3-20 个字符"
            required
          />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="reg-email">邮箱</label>
        <div class="field-with-icon">
          <BaseIcon name="email" size="18px" />
          <input
            id="reg-email"
            v-model="form.email"
            type="email"
            autocomplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="reg-password">密码</label>
        <div class="field-with-icon">
          <BaseIcon name="lock" size="18px" />
          <input
            id="reg-password"
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            placeholder="至少 6 位"
            required
            minlength="6"
          />
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="reg-confirm">确认密码</label>
        <div class="field-with-icon">
          <BaseIcon name="lock" size="18px" />
          <input
            id="reg-confirm"
            v-model="form.confirm"
            type="password"
            autocomplete="new-password"
            placeholder="再输入一次"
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
        <span>{{ loading ? '注册中…' : '注册并登录' }}</span>
        <BaseIcon v-if="!loading" name="arrow-right" size="18px" />
      </button>

      <p class="form-footer">已有账号？<router-link to="/login">去登录</router-link></p>
    </form>
  </AuthShell>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
</style>