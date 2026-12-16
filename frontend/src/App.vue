<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const loggedIn = computed(() => auth.isLoggedIn)

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <router-link to="/" class="brand">
        <span class="brand-mark">W</span>
        <span>衣柜搭配</span>
      </router-link>
      <nav class="nav">
        <router-link to="/">首页</router-link>
        <template v-if="loggedIn">
          <router-link to="/wardrobe">我的衣柜</router-link>
          <router-link to="/outfit">搭配板</router-link>
          <router-link to="/recommend">今日推荐</router-link>
          <router-link to="/outfits">我的搭配</router-link>
          <router-link to="/settings">设置</router-link>
          <button class="link-btn" @click="logout">退出</button>
        </template>
        <template v-else>
          <router-link to="/login">登录</router-link>
          <router-link to="/register">注册</router-link>
        </template>
      </nav>
    </header>
    <main class="main">
      <router-view />
    </main>
  </div>
</template>

<style>
:root {
  --bg: #faf8f5;
  --surface: #ffffff;
  --ink: #2a2622;
  --muted: #7a736b;
  --line: #eae4dc;
  --brand: #b6765a;
  --brand-soft: #f3e7df;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: var(--ink);
  background: var(--bg);
}
* { box-sizing: border-box; }
body { margin: 0; }
a { color: inherit; text-decoration: none; }
button { font: inherit; cursor: pointer; }
</style>

<style scoped>
.app-shell { min-height: 100vh; display: flex; flex-direction: column; }
.topbar {
  height: 64px; padding: 0 24px; background: var(--surface);
  border-bottom: 1px solid var(--line);
  display: flex; align-items: center; justify-content: space-between;
  position: sticky; top: 0; z-index: 20;
}
.brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; }
.brand-mark {
  width: 32px; height: 32px; border-radius: 10px; background: var(--brand);
  color: #fff; display: grid; place-items: center; font-family: Georgia, serif;
}
.nav { display: flex; align-items: center; gap: 20px; font-size: 14px; }
.nav a:hover { color: var(--brand); }
.link-btn { border: 0; background: none; color: var(--muted); padding: 0; }
.link-btn:hover { color: var(--brand); }
.main { flex: 1; width: 100%; max-width: 1120px; margin: 0 auto; padding: 32px 20px; }
@media (max-width: 600px) {
  .topbar { padding: 0 16px; }
  .nav { gap: 12px; font-size: 13px; }
  .main { padding: 20px 14px; }
}
</style>
