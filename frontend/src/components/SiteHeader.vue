<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseIcon from '@/components/BaseIcon.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const loggedIn = computed(() => auth.isLoggedIn)
const mobileOpen = ref(false)
const scrolled = ref(false)

const navItems = computed(() =>
  loggedIn.value
    ? [
        { label: '首页', to: '/', icon: 'home', exact: true },
        { label: '我的衣柜', to: '/wardrobe', icon: 't-shirt' },
        { label: '搭配板', to: '/outfit', icon: 'layers' },
        { label: '今日推荐', to: '/recommend', icon: 'magic-wand' },
        { label: '我的搭配', to: '/outfits', icon: 'bookmark' },
        { label: '设置', to: '/settings', icon: 'settings' },
      ]
    : [
        { label: '首页', to: '/', icon: 'home', exact: true },
        { label: '登录', to: '/login', icon: 'user' },
        { label: '注册', to: '/register', icon: 'plus' },
      ],
)

function isActive(item) {
  const path = route.path || ''
  return item.exact ? path === item.to : path.startsWith(item.to)
}

function close() {
  mobileOpen.value = false
}

function toggle() {
  mobileOpen.value = !mobileOpen.value
}

function logout() {
  auth.logout()
  close()
  router.push({ name: 'login' })
}

function onScroll() {
  scrolled.value = typeof window !== 'undefined' && window.scrollY > 16
}

watch(mobileOpen, (open) => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

watch(() => route.fullPath, close)

onMounted(() => {
  if (typeof window !== 'undefined') {
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', onScroll)
  }
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled }" @keydown.esc="close">
    <div class="container header-inner">
      <router-link to="/" class="brand" @click="close">
        <span class="brand-mark"><BaseIcon name="hanger" size="22px" /></span>
        <span class="brand-text">
          <span class="brand-name">衣柜搭配</span>
          <span class="brand-sub">WARDROBE ATELIER</span>
        </span>
      </router-link>

      <nav class="desktop-nav" aria-label="主导航">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :class="{ 'is-active': isActive(item) }"
        >
          <BaseIcon :name="item.icon" size="17px" />
          <span>{{ item.label }}</span>
        </router-link>
        <button
          v-if="loggedIn"
          type="button"
          class="nav-link nav-logout"
          aria-label="退出登录"
          @click="logout"
        >
          <BaseIcon name="arrow-right" size="17px" />
          <span>退出</span>
        </button>
      </nav>

      <button
        type="button"
        class="menu-toggle"
        :aria-expanded="String(mobileOpen)"
        aria-controls="mobile-nav"
        aria-label="切换导航菜单"
        @click="toggle"
      >
        <span class="bar" />
        <span class="bar" />
        <span class="bar" />
      </button>
    </div>

    <Transition name="drawer">
      <div v-if="mobileOpen" class="mobile-layer">
        <div class="mobile-backdrop" @click="close" />
        <nav id="mobile-nav" class="mobile-nav" aria-label="移动端导航">
          <router-link
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="mobile-link"
            :class="{ 'is-active': isActive(item) }"
            @click="close"
          >
            <BaseIcon :name="item.icon" size="20px" />
            <span>{{ item.label }}</span>
          </router-link>
          <button
            v-if="loggedIn"
            type="button"
            class="mobile-link is-logout"
            @click="logout"
          >
            <BaseIcon name="arrow-right" size="20px" />
            <span>退出登录</span>
          </button>
        </nav>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 60;
  height: var(--header-h);
  border-bottom: 1px solid var(--line);
  transition:
    height var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

/* 毛玻璃背景放伪元素：避免 backdrop-filter 给 fixed 抽屉创建包含块 */
.site-header::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: rgba(255, 251, 244, 0.86);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  transition: background-color var(--dur-base) var(--ease-out);
}

.site-header.is-scrolled {
  height: 60px;
  box-shadow: var(--shadow-sm);
}

.site-header.is-scrolled::before {
  background: rgba(255, 251, 244, 0.96);
}

.header-inner {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  flex: none;
}

.brand:hover {
  color: inherit;
}

.brand-mark {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--brand);
  color: #fff8ee;
  box-shadow: 0 4px 12px rgba(154, 82, 56, 0.28);
  transition: transform var(--dur-base) var(--ease-spring);
}

.brand:hover .brand-mark {
  transform: rotate(-8deg) scale(1.04);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand-name {
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.brand-sub {
  margin-top: 2px;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--muted);
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 13px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--ink-soft);
  font-size: 14px;
  white-space: nowrap;
  transition:
    background-color var(--dur-base) var(--ease-out),
    color var(--dur-base) var(--ease-out);
}

.nav-link:hover {
  background: var(--surface-2);
  color: var(--brand-strong);
}

.nav-link.is-active {
  background: var(--brand-soft);
  color: var(--brand-strong);
  font-weight: 600;
}

.nav-logout {
  margin-left: 4px;
  color: var(--muted);
}

.menu-toggle {
  display: none;
  width: 44px;
  height: 44px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.menu-toggle .bar {
  width: 20px;
  height: 2px;
  border-radius: 2px;
  background: var(--ink);
  transition:
    transform var(--dur-base) var(--ease-out),
    opacity var(--dur-fast);
}

.menu-toggle[aria-expanded='true'] .bar:nth-child(1) {
  transform: translateY(7px) rotate(45deg);
}

.menu-toggle[aria-expanded='true'] .bar:nth-child(2) {
  opacity: 0;
}

.menu-toggle[aria-expanded='true'] .bar:nth-child(3) {
  transform: translateY(-7px) rotate(-45deg);
}

.mobile-layer {
  position: fixed;
  inset: var(--header-h) 0 0;
  z-index: 55;
}

.mobile-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(43, 33, 27, 0.4);
  backdrop-filter: blur(4px);
}

.mobile-nav {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 100%;
  overflow-y: auto;
  padding: 12px 16px 24px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  box-shadow: var(--shadow-md);
}

.mobile-link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  font-size: 15px;
  text-align: left;
}

.mobile-link.is-active {
  background: var(--brand-soft);
  color: var(--brand-strong);
  font-weight: 600;
}

.mobile-link.is-logout {
  margin-top: 6px;
  border-top: 1px solid var(--line);
  border-radius: 0;
  color: var(--muted);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity var(--dur-base) var(--ease-out);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-active .mobile-nav {
  animation: slide-up-soft var(--dur-enter) var(--ease-out);
}

@media (max-width: 860px) {
  .desktop-nav {
    display: none;
  }

  .menu-toggle {
    display: flex;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-header,
  .brand-mark,
  .nav-link,
  .drawer-enter-active,
  .drawer-leave-active {
    transition-duration: 120ms;
  }

  .brand:hover .brand-mark,
  .drawer-enter-active .mobile-nav {
    animation: none;
    transform: none;
  }
}
</style>