import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/api/http'
import HomeView from '@/views/HomeView.vue'
import LoginView from '@/views/LoginView.vue'
import RegisterView from '@/views/RegisterView.vue'
import WardrobeView from '@/views/WardrobeView.vue'
import OutfitView from '@/views/OutfitView.vue'
import OutfitListView from '@/views/OutfitListView.vue'
import RecommendView from '@/views/RecommendView.vue'
import SettingsView from '@/views/SettingsView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
    { path: '/wardrobe', name: 'wardrobe', component: WardrobeView, meta: { requiresAuth: true } },
    { path: '/outfit', name: 'outfit', component: OutfitView, meta: { requiresAuth: true } },
    { path: '/outfits', name: 'outfits', component: OutfitListView, meta: { requiresAuth: true } },
    { path: '/recommend', name: 'recommend', component: RecommendView, meta: { requiresAuth: true } },
    { path: '/settings', name: 'settings', component: SettingsView, meta: { requiresAuth: true } },
  ],
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !getToken()) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if ((to.name === 'login' || to.name === 'register') && getToken()) {
    return { name: 'home' }
  }
})

export default router
