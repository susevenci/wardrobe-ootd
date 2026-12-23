<script setup>
import BaseIcon from '@/components/BaseIcon.vue'
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-grid">
      <div class="footer-brand">
        <div class="footer-heading">
          <span class="footer-mark"><BaseIcon name="hanger" size="18px" /></span>
          <span>衣柜搭配</span>
        </div>
        <p class="footer-tagline">
          把每天想穿的，提前放进衣橱。<br />
          像整理手账一样，整理你的风格。
        </p>
        <p class="footer-en">WARDROBE ATELIER · EST. 2026</p>
      </div>

      <div class="footer-col">
        <h2 class="footer-title">快捷导航</h2>
        <ul>
          <li><router-link to="/">首页</router-link></li>
          <li><router-link to="/wardrobe">我的衣柜</router-link></li>
          <li><router-link to="/outfit">搭配板</router-link></li>
          <li><router-link to="/recommend">今日推荐</router-link></li>
          <li><router-link to="/settings">设置</router-link></li>
        </ul>
      </div>

      <div class="footer-col">
        <h2 class="footer-title">素材与许可</h2>
        <ul class="footer-credits">
          <li>图标 · IconScout / Phosphor Icons (MIT)</li>
          <li>插画 · Design Circle</li>
          <li>动效 · lottie-web（本地播放）</li>
          <li>全部素材本地化，离线亦可显示</li>
        </ul>
      </div>
    </div>

    <div class="container footer-bottom">
      <span>© 2026 衣柜搭配 · Wardrobe Atelier</span>
      <span>为你的数字衣帽间而作</span>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: auto;
  background: var(--bg-deep);
  border-top: 1px solid var(--line);
  color: var(--ink-soft);
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 0.8fr 1fr;
  gap: var(--space-7);
  padding-top: var(--space-7);
  padding-bottom: var(--space-6);
}

.footer-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
}

.footer-mark {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: var(--brand);
  color: #fff8ee;
}

.footer-tagline {
  margin-top: 14px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--muted);
}

.footer-en {
  margin-top: 12px;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--muted);
}

.footer-title {
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--brand);
  margin-bottom: 12px;
}

.footer-col ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}

.footer-col a:hover {
  color: var(--brand);
}

.footer-credits li {
  line-height: 1.6;
}

.footer-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding-top: var(--space-4);
  padding-bottom: var(--space-4);
  border-top: 1px solid var(--line);
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--muted);
}

@media (max-width: 860px) {
  .footer-grid {
    grid-template-columns: 1fr 1fr;
    gap: var(--space-5);
  }

  .footer-brand {
    grid-column: 1 / -1;
  }
}

@media (max-width: 560px) {
  .footer-grid {
    grid-template-columns: 1fr;
  }

  .footer-bottom {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>