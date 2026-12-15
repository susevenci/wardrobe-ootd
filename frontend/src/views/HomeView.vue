<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

function enter() {
  router.push(auth.isLoggedIn ? { name: 'wardrobe' } : { name: 'login' })
}
</script>

<template>
  <section class="hero">
    <div class="hero-text">
      <p class="eyebrow">你的数字衣帽间</p>
      <h1>衣服很多，<br>却总觉得没衣服穿？</h1>
      <p class="lead">把衣柜搬进手机，拍照入库、智能打标、自由叠穿搭配。让每一件衣服都有出场的机会。</p>
      <button class="cta" @click="enter">开始整理衣柜 →</button>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="card card-back"></div>
      <div class="card card-mid"></div>
      <div class="card card-front">
        <div class="hanger"></div>
        <div class="outfit">
          <span class="piece top">上装</span>
          <span class="piece bottom">下装</span>
          <span class="piece shoes">鞋履</span>
        </div>
      </div>
    </div>
  </section>

  <section class="features">
    <div class="feature">
      <span class="num">01</span>
      <h3>拍照入库</h3>
      <p>上传自己的衣服，标注颜色、季节与场合，打造专属数字衣柜。</p>
    </div>
    <div class="feature">
      <span class="num">02</span>
      <h3>自由叠穿</h3>
      <p>上衣打底、针织、外套层层叠加；裙子配长袜也能轻松组合。</p>
    </div>
    <div class="feature">
      <span class="num">03</span>
      <h3>智能推荐</h3>
      <p>按季节与场合，基于颜色协调规则为你生成可穿的搭配方案。</p>
    </div>
  </section>
</template>

<style scoped>
.hero {
  display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 48px; align-items: center;
  padding: 40px 0 64px;
}
.eyebrow { color: var(--brand); font-weight: 600; letter-spacing: 2px; font-size: 14px; }
h1 { font-size: clamp(32px, 5vw, 52px); line-height: 1.2; margin: 16px 0 20px; }
.lead { color: var(--muted); font-size: 16px; line-height: 1.8; max-width: 440px; }
.cta {
  margin-top: 24px; border: 0; background: var(--brand); color: #fff;
  padding: 14px 28px; border-radius: 12px; font-size: 16px; font-weight: 600;
}
.cta:hover { filter: brightness(0.94); }
.hero-art { position: relative; height: 320px; }
.card {
  position: absolute; width: 240px; height: 280px; border-radius: 20px;
  left: 50%; top: 50%; transform: translate(-50%, -50%);
}
.card-back { background: #eadfd4; transform: translate(-38%, -56%) rotate(8deg); }
.card-mid { background: #dcc9b8; transform: translate(-62%, -44%) rotate(-8deg); }
.card-front {
  background: var(--surface); border: 1px solid var(--line);
  box-shadow: 0 18px 40px rgba(60, 40, 25, 0.12);
  display: flex; flex-direction: column; align-items: center; padding-top: 18px;
}
.hanger { width: 44px; height: 22px; border: 3px solid var(--brand); border-bottom: 0; border-radius: 22px 22px 0 0; }
.outfit { display: flex; flex-direction: column; gap: 10px; width: 100%; padding: 14px 24px; }
.piece {
  display: block; text-align: center; padding: 18px; border-radius: 12px;
  background: var(--brand-soft); color: var(--brand); font-size: 13px; font-weight: 600;
}
.piece.bottom { background: #eef1ea; color: #6b7a5a; }
.piece.shoes { background: #eaeaf1; color: #5a5a7a; }
.features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; border-top: 1px solid var(--line); padding-top: 32px; }
.feature { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 24px; }
.num { color: var(--brand); font-family: Georgia, serif; font-size: 20px; }
.feature h3 { margin: 8px 0; font-size: 18px; }
.feature p { color: var(--muted); font-size: 14px; line-height: 1.7; margin: 0; }
@media (max-width: 800px) {
  .hero { grid-template-columns: 1fr; gap: 24px; padding-bottom: 40px; }
  .hero-art { height: 260px; }
  .features { grid-template-columns: 1fr; }
}
</style>
