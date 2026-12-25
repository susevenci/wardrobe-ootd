<script setup>
import BaseIcon from '@/components/BaseIcon.vue'
import LottiePlayer from '@/components/LottiePlayer.vue'

defineProps({
  icon: { type: String, default: 'hanger' },
  lottie: { type: String, default: '' },
  title: { type: String, required: true },
  description: { type: String, default: '' },
})
</script>

<template>
  <div class="empty-state">
    <div class="empty-visual" aria-hidden="true">
      <LottiePlayer
        v-if="lottie"
        :name="lottie"
        size="160px"
        :loop="true"
      />
      <span v-else class="empty-icon-wrap">
        <BaseIcon :name="icon" size="36px" />
      </span>
    </div>
    <h2 class="empty-title">{{ title }}</h2>
    <p v-if="description" class="empty-desc">{{ description }}</p>
    <div v-if="$slots.default" class="empty-actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: clamp(32px, 6vw, 64px) 24px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-xl);
  background: var(--surface);
}

.empty-visual {
  display: grid;
  place-items: center;
  min-height: 120px;
}

.empty-icon-wrap {
  width: 84px;
  height: 84px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
}

.empty-title {
  margin-top: 8px;
  font-family: var(--font-serif);
  font-size: 22px;
}

.empty-desc {
  max-width: 420px;
  margin-top: 8px;
  font-size: 14px;
  color: var(--muted);
}

.empty-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  flex-wrap: wrap;
  margin-top: var(--space-5);
}
</style>