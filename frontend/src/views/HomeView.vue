<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BaseIcon from '@/components/BaseIcon.vue'
import LottiePlayer from '@/components/LottiePlayer.vue'
import vReveal from '@/composables/useReveal'
import tailorSewing from '@/assets/illustrations/tailor-sewing.svg'

const router = useRouter()
const auth = useAuthStore()

const stats = [
  { num: '4', label: '大部位分类' },
  { num: '3', label: '套推荐方案' },
  { num: '1', label: '键合成整套图' },
  { num: '0', label: '门槛 · 不配 AI 也能用' },
]

const features = [
  {
    num: '01',
    icon: 'upload',
    title: '拍照入库',
    desc: '上传自己的衣服，标注颜色、季节与场合，打造专属数字衣柜。',
    kind: 'pieces',
  },
  {
    num: '02',
    icon: 'layers',
    title: '自由叠穿',
    desc: '上衣打底、针织、外套层层叠加；裙子配长袜也能轻松组合。',
    kind: 'layers',
  },
  {
    num: '03',
    icon: 'magic-wand',
    title: '智能推荐',
    desc: '按季节与场合，基于颜色协调规则为你生成可穿的搭配方案。',
    kind: 'swatches',
  },
]

const notes = [
  { icon: 'image', text: '一键清理图片背景，让衣物干干净净地挂进衣橱' },
  { icon: 'layers', text: '按内搭、外搭与鞋履自由叠穿，拖放微调每一层' },
  { icon: 'bookmark', text: '保存喜欢的整套 look，随时载入搭配板再调整' },
]

function enter() {
  router.push(auth.isLoggedIn ? { name: 'wardrobe' } : { name: 'login' })
}
</script>

<template>
  <div class="home-page">
    <!-- ==================== Hero ==================== -->
    <section class="hero container">
      <div class="hero-copy">
        <p class="hero-eyebrow hero-anim" style="--anim-i: 0">
          <BaseIcon name="hanger" size="14px" />
          <span>YOUR DIGITAL WARDROBE · EST. 2026</span>
        </p>
        <h1 class="hero-title">
          <span class="hero-line hero-anim" style="--anim-i: 1">衣服很多，</span>
          <span class="hero-line hero-anim" style="--anim-i: 2">
            却总觉得<span class="accent">没衣服穿</span>？
          </span>
        </h1>
        <p class="hero-lead hero-anim" style="--anim-i: 3">
          把衣柜搬进手机，拍照入库、智能打标、自由叠穿搭配。让每一件衣服都有出场的机会。
        </p>
        <div class="hero-cta hero-anim" style="--anim-i: 4">
          <button type="button" class="btn btn-lg" @click="enter">
            <span>开始整理衣柜</span>
            <BaseIcon name="arrow-right" size="18px" />
          </button>
          <a class="btn btn-lg btn-ghost" href="#how-it-works">
            <BaseIcon name="help" size="18px" />
            <span>看看怎么用</span>
          </a>
        </div>
        <div class="hero-badges hero-anim" style="--anim-i: 5">
          <span class="tag"><BaseIcon name="check" size="13px" />本地估算</span>
          <span class="tag"><BaseIcon name="magic-wand" size="13px" />AI 可选</span>
          <span class="tag"><BaseIcon name="layers" size="13px" />自由叠穿</span>
        </div>
      </div>

      <div class="hero-stage hero-anim" style="--anim-i: 6" aria-hidden="true">
        <div class="mirror-arch">
          <div class="mirror-inner">
            <div class="look-tag">
              <span class="look-tag-hole" />
              <div class="hero-lottie">
                <LottiePlayer name="hanger" size="200px" />
              </div>
              <span class="look-tag-caption">ATELIER · NO. 01</span>
            </div>

            <div class="float-card float-top" style="--float-delay: 0">
              <BaseIcon name="t-shirt" size="20px" />
              <span>TOP</span>
            </div>
            <div class="float-card float-bottom" style="--float-delay: 900">
              <BaseIcon name="trousers" size="20px" />
              <span>BOTTOM</span>
            </div>
            <div class="float-card float-shoes" style="--float-delay: 1800">
              <BaseIcon name="shoes" size="20px" />
              <span>SHOES</span>
            </div>

            <div class="look-mini" style="--float-delay: 1200">
              <span class="look-mini-eyebrow">LOOK 01 · 今日搭配</span>
              <div class="look-mini-swatches">
                <i class="dot" style="background: #9a5238" />
                <i class="dot" style="background: #e3d5c4" />
                <i class="dot" style="background: #5f6648" />
                <i class="dot" style="background: #2b211b" />
              </div>
              <span class="look-mini-script">Sunday in the atelier</span>
            </div>

            <div class="atelier-stamp">
              <span>ATELIER</span>
              <small>EST. 2026</small>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==================== 数据条 ==================== -->
    <section class="stats-band">
      <div class="container stats-grid">
        <div v-for="s in stats" :key="s.label" class="stat-item">
          <span class="stat-num tabular">{{ s.num }}</span>
          <span class="stat-label">{{ s.label }}</span>
        </div>
      </div>
    </section>

    <!-- ==================== 功能三步 ==================== -->
    <section id="how-it-works" class="container section-block">
      <div class="section-head" v-reveal>
        <span class="section-eyebrow">HOW IT WORKS</span>
        <h2 class="section-title">从衣柜到整套 look，只要三步</h2>
        <p class="section-sub">把杂乱的衣橱变成一本随时可翻的风格手账</p>
      </div>

      <div class="feature-grid">
        <article
          v-for="(f, idx) in features"
          :key="f.num"
          class="feature-card card-surface"
          v-reveal
          :style="{ '--i': idx }"
        >
          <div class="feature-top">
            <span class="feature-icon"><BaseIcon :name="f.icon" size="24px" /></span>
            <span class="feature-num">{{ f.num }}</span>
          </div>
          <h3>{{ f.title }}</h3>
          <p>{{ f.desc }}</p>
          <div class="feature-mini" aria-hidden="true">
            <template v-if="f.kind === 'pieces'">
              <BaseIcon name="t-shirt" size="20px" />
              <BaseIcon name="trousers" size="20px" />
              <BaseIcon name="shoes" size="20px" />
            </template>
            <template v-else-if="f.kind === 'layers'">
              <span class="mini-layer mini-layer-1" />
              <span class="mini-layer mini-layer-2" />
              <span class="mini-layer mini-layer-3" />
            </template>
            <template v-else>
              <i class="dot" style="background: #9a5238" />
              <i class="dot" style="background: #5f6648" />
              <i class="dot" style="background: #c8963e" />
              <BaseIcon name="star" size="18px" class="mini-star" />
            </template>
          </div>
        </article>
      </div>
    </section>

    <!-- ==================== 衣橱手账 ==================== -->
    <section class="container section-block">
      <div class="notes-grid" v-reveal>
        <div class="notes-art">
          <div class="notes-frame">
            <img :src="tailorSewing" alt="裁缝正在使用缝纫机" />
          </div>
          <span class="notes-tape" aria-hidden="true" />
        </div>
        <div class="notes-copy">
          <span class="section-eyebrow">ATELIER NOTES</span>
          <h2 class="section-title">像裁缝一样，整理你的衣橱</h2>
          <p class="notes-lead">
            每一件衣服都值得被认真对待。从拍照入库到搭配成册，慢慢拼出属于自己的日常风格。
          </p>
          <ul class="notes-list">
            <li v-for="n in notes" :key="n.text">
              <span class="notes-icon"><BaseIcon :name="n.icon" size="18px" /></span>
              <span>{{ n.text }}</span>
            </li>
          </ul>
          <button type="button" class="btn-link" @click="enter">
            <span>去我的衣柜</span>
            <BaseIcon name="arrow-right" size="18px" />
          </button>
        </div>
      </div>
    </section>

    <!-- ==================== 底部 CTA ==================== -->
    <section class="container bottom-cta-wrap">
      <div class="bottom-cta" v-reveal>
        <div class="cta-dash" aria-hidden="true" />
        <p class="cta-text">把今天想穿的，提前放进衣橱。</p>
        <button type="button" class="btn btn-lg cta-btn" @click="enter">
          <span>开始整理</span>
          <BaseIcon name="arrow-right" size="18px" />
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-page {
  padding-bottom: var(--space-8);
}

/* ---------- Hero ---------- */
.hero {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: clamp(24px, 4vw, 56px);
  align-items: center;
  min-height: 560px;
  padding-top: 48px;
  padding-bottom: 56px;
}

.hero-anim {
  animation: fade-up var(--dur-hero) var(--ease-out) backwards;
  animation-delay: calc(var(--anim-i, 0) * 80ms);
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--brand);
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.16em;
}

.hero-title {
  margin: 22px 0 18px;
  font-family: var(--font-serif);
  font-size: clamp(34px, 4.4vw, 56px);
  font-weight: 600;
  line-height: 1.28;
}

.hero-line {
  display: block;
}

.accent {
  position: relative;
  white-space: nowrap;
  color: var(--brand);
  font-style: italic;
  background-image: linear-gradient(var(--brand-soft), var(--brand-soft));
  background-repeat: no-repeat;
  background-position: 0 88%;
  background-size: 100% 8px;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}

.hero-lead {
  max-width: 470px;
  font-size: 16px;
  line-height: 1.85;
  color: var(--muted);
}

.hero-cta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 28px;
}

.hero-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 22px;
}

.hero-badges .tag .app-icon {
  color: var(--olive);
}

/* ---------- Hero 场景 ---------- */
.hero-stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 480px;
}

.mirror-arch {
  position: relative;
  width: min(420px, 100%);
  aspect-ratio: 4 / 5;
  border-radius: 210px 210px var(--radius-xl) var(--radius-xl);
  background: linear-gradient(160deg, var(--surface) 0%, var(--surface-2) 100%);
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-lg);
}

.mirror-inner {
  position: absolute;
  inset: 14px;
  border: 1px dashed var(--line-strong);
  border-radius: 196px 196px 18px 18px;
}

.look-tag {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -54%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 20px 26px 16px;
  border-radius: var(--radius-lg);
  background: var(--ink);
  color: #fff8ee;
  box-shadow: var(--shadow-md);
}

.look-tag-hole {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(255, 248, 238, 0.5);
  background: var(--bg-deep);
}

.hero-lottie {
  display: grid;
  place-items: center;
}

.look-tag-caption {
  font-family: var(--font-latin);
  font-size: 9px;
  letter-spacing: 0.22em;
  color: rgba(255, 248, 238, 0.7);
}

.float-card {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-sm);
  color: var(--brand);
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.14em;
  animation: float 7s ease-in-out infinite alternate;
  animation-delay: calc(var(--float-delay, 0) * 1ms);
}

.float-top {
  top: 16%;
  left: -24px;
}

.float-bottom {
  top: 44%;
  right: -30px;
  color: var(--olive);
}

.float-shoes {
  bottom: 20%;
  left: -16px;
  color: var(--ink-soft);
}

.look-mini {
  position: absolute;
  right: -18px;
  bottom: 10%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  border-radius: 14px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-md);
  transform: rotate(2deg);
  animation: float 8s ease-in-out infinite alternate;
  animation-delay: calc(var(--float-delay, 0) * 1ms);
}

.look-mini-eyebrow {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.look-mini-swatches {
  display: flex;
  gap: 5px;
}

.look-mini-script {
  font-family: var(--font-latin);
  font-style: italic;
  font-size: 12px;
  color: var(--ink-soft);
}

.atelier-stamp {
  position: absolute;
  z-index: 3;
  top: 7%;
  right: 3%;
  width: 70px;
  height: 70px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px double var(--brand);
  border-radius: 50%;
  background: rgba(255, 251, 244, 0.72);
  color: var(--brand);
  transform: rotate(12deg);
  opacity: 0.95;
}

.atelier-stamp span {
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.1em;
}

.atelier-stamp small {
  font-family: var(--font-latin);
  font-size: 7px;
  letter-spacing: 0.14em;
}

/* ---------- 数据条 ---------- */
.stats-band {
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  background: rgba(255, 251, 244, 0.55);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding-top: 24px;
  padding-bottom: 24px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}

.stat-item + .stat-item {
  border-left: 1px dashed var(--line-strong);
}

.stat-num {
  font-family: var(--font-latin);
  font-size: 32px;
  color: var(--brand);
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--muted);
}

/* ---------- 通用章节 ---------- */
.section-block {
  margin-top: var(--space-8);
}

.section-head {
  text-align: center;
  margin-bottom: var(--space-6);
}

.section-eyebrow {
  display: inline-block;
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.22em;
  color: var(--brand);
}

.section-sub {
  margin-top: 8px;
  font-size: 14px;
  color: var(--muted);
}

/* ---------- 三步功能卡 ---------- */
.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 22px;
}

.feature-card {
  display: flex;
  flex-direction: column;
  padding: 26px;
  transition:
    transform var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out);
}

.feature-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
}

.feature-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.feature-icon {
  width: 52px;
  height: 52px;
  display: grid;
  place-items: center;
  border-radius: 16px;
  background: var(--brand-soft);
  color: var(--brand);
  transition: transform var(--dur-base) var(--ease-spring);
}

.feature-card:hover .feature-icon {
  transform: rotate(-8deg) scale(1.06);
}

.feature-num {
  font-family: var(--font-latin);
  font-size: 22px;
  color: var(--line-strong);
}

.feature-card h3 {
  font-family: var(--font-serif);
  font-size: 20px;
  margin-bottom: 8px;
}

.feature-card p {
  font-size: 14px;
  line-height: 1.75;
  color: var(--muted);
  flex: 1;
}

.feature-mini {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 54px;
  margin-top: 18px;
  padding: 0 14px;
  border-top: 1px dashed var(--line-strong);
  color: var(--muted);
}

.mini-layer {
  width: 42px;
  height: 30px;
  border-radius: 6px;
  border: 1px solid var(--line-strong);
}

.mini-layer-1 {
  background: var(--brand-soft);
  transform: rotate(-6deg);
}

.mini-layer-2 {
  background: var(--olive-soft);
  transform: translateY(-4px);
}

.mini-layer-3 {
  background: var(--bg-deep);
  transform: rotate(6deg);
}

.mini-star {
  margin-left: auto;
  color: var(--gold);
}

/* ---------- 衣橱手账 ---------- */
.notes-grid {
  position: relative;
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: clamp(28px, 5vw, 64px);
  align-items: center;
  padding: 40px 0;
  border-top: 1px dashed var(--line-strong);
  border-bottom: 1px dashed var(--line-strong);
}

.notes-art {
  position: relative;
  display: grid;
  place-items: center;
}

.notes-frame {
  width: min(400px, 100%);
  padding: 18px 18px 28px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  box-shadow: var(--shadow-md);
  transform: rotate(-1.5deg);
}

.notes-frame img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: contain;
  border-radius: 6px;
  background: var(--surface-2);
}

.notes-tape {
  position: absolute;
  top: -8px;
  left: 50%;
  width: 96px;
  height: 24px;
  transform: translateX(-50%) rotate(-2deg);
  background: rgba(200, 150, 62, 0.28);
  border: 1px solid rgba(200, 150, 62, 0.35);
}

.notes-lead {
  margin: 14px 0 20px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--muted);
}

.notes-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
}

.notes-list li {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  color: var(--ink-soft);
}

.notes-icon {
  width: 34px;
  height: 34px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--olive-soft);
  color: var(--olive);
}

/* ---------- 底部 CTA ---------- */
.bottom-cta-wrap {
  margin-top: var(--space-8);
}

.bottom-cta {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
  padding: 40px 48px;
  border-radius: var(--radius-xl);
  background: var(--brand);
  color: #fff8ee;
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.cta-dash {
  position: absolute;
  inset: 12px;
  border: 1px dashed rgba(255, 248, 238, 0.42);
  border-radius: 20px;
  pointer-events: none;
}

.cta-text {
  position: relative;
  font-family: var(--font-serif);
  font-size: clamp(22px, 3vw, 30px);
}

.cta-btn {
  position: relative;
  background: #fff8ee;
  color: var(--brand-strong);
}

.cta-btn:hover:not(:disabled) {
  background: var(--surface-2);
  color: var(--brand-strong);
}

/* ---------- 响应式 ---------- */
@media (max-width: 960px) {
  .hero {
    grid-template-columns: 1fr;
    min-height: 0;
  }

  .hero-stage {
    min-height: 400px;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }

  .notes-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 700px) {
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 18px 0;
  }

  .stat-item:nth-child(3) {
    border-left: 0;
  }

  .bottom-cta {
    padding: 32px 24px;
  }

  .float-card,
  .look-mini {
    transform: scale(0.86);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-anim,
  .float-card,
  .look-mini {
    animation: none;
  }
}
</style>