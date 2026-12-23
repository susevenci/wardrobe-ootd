<script setup>
import BaseIcon from '@/components/BaseIcon.vue'

defineProps({
  eyebrow: { type: String, default: 'WARDROBE ATELIER' },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  quote: {
    type: String,
    default: '衣橱不是仓库，是你每天的风格手账。',
  },
  illustration: { type: String, default: '' },
  illustrationAlt: { type: String, default: '' },
})
</script>

<template>
  <section class="auth-shell">
    <aside class="auth-brand" aria-hidden="true">
      <div class="brand-frame">
        <div class="brand-top">
          <span class="brand-mark"><BaseIcon name="hanger" size="22px" /></span>
          <span class="brand-en">{{ eyebrow }}</span>
        </div>

        <blockquote class="brand-quote">{{ quote }}</blockquote>

        <div v-if="illustration" class="brand-art">
          <img :src="illustration" :alt="illustrationAlt" />
        </div>

        <div class="brand-keywords">
          <span>整理</span>
          <span>叠穿</span>
          <span>推荐</span>
        </div>
      </div>
    </aside>

    <div class="auth-panel">
      <div class="auth-form-wrap">
        <span class="auth-eyebrow">{{ eyebrow }}</span>
        <h1>{{ title }}</h1>
        <p v-if="subtitle" class="auth-sub">{{ subtitle }}</p>
        <slot />
      </div>
    </div>
  </section>
</template>

<style scoped>
.auth-shell {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  max-width: 1040px;
  min-height: 620px;
  margin: 0 auto;
  border-radius: var(--radius-xl);
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-lg);
  animation: modal-in 420ms var(--ease-out);
}

.auth-brand {
  position: relative;
  padding: 28px;
  background: var(--ink);
  color: #fff8ee;
  display: flex;
}

.brand-frame {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 28px;
  border: 1px dashed rgba(255, 248, 238, 0.28);
  border-radius: var(--radius-lg);
}

.brand-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--brand);
  color: #fff8ee;
}

.brand-en {
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.2em;
  color: rgba(255, 248, 238, 0.72);
}

.brand-quote {
  margin: 48px 0 24px;
  font-family: var(--font-serif);
  font-size: clamp(24px, 3vw, 32px);
  line-height: 1.55;
  font-weight: 500;
}

.brand-art {
  margin: auto;
  width: min(320px, 100%);
  aspect-ratio: 4 / 3;
  display: grid;
  place-items: center;
  padding: 18px;
  border-radius: var(--radius-lg);
  background: rgba(255, 248, 238, 0.08);
  border: 1px solid rgba(255, 248, 238, 0.14);
}

.brand-art img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.brand-keywords {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
}

.brand-keywords span {
  padding: 5px 14px;
  border: 1px solid rgba(255, 248, 238, 0.28);
  border-radius: var(--radius-pill);
  font-size: 12px;
  letter-spacing: 0.12em;
  color: rgba(255, 248, 238, 0.85);
}

.auth-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(28px, 5vw, 56px);
}

.auth-form-wrap {
  width: 100%;
  max-width: 380px;
}

.auth-eyebrow {
  display: inline-block;
  font-family: var(--font-latin);
  font-size: 11px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.auth-form-wrap h1 {
  margin: 8px 0 6px;
  font-family: var(--font-serif);
  font-size: 30px;
}

.auth-sub {
  margin-bottom: 28px;
  font-size: 14px;
  color: var(--muted);
}

@media (max-width: 860px) {
  .auth-shell {
    grid-template-columns: 1fr;
    min-height: 0;
  }

  .auth-brand {
    display: none;
  }

  .auth-panel {
    padding: 32px 20px 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-shell {
    animation: none;
  }
}
</style>