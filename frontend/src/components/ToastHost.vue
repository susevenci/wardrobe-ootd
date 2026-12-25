<script setup>
import BaseIcon from '@/components/BaseIcon.vue'
import LottiePlayer from '@/components/LottiePlayer.vue'
import { toastItems, useToast } from '@/composables/useToast'

const { dismiss } = useToast()

function iconOf(item) {
  return item.type === 'error' ? 'warning' : item.type === 'info' ? 'help' : 'check'
}
</script>

<template>
  <TransitionGroup
    tag="div"
    name="toast"
    class="toast-host"
    role="status"
    aria-live="polite"
  >
    <div
      v-for="item in toastItems"
      :key="item.id"
      class="toast"
      :class="{
        'is-error': item.type === 'error',
        'is-info': item.type === 'info',
        'has-lottie': item.lottie === 'success',
      }"
    >
      <LottiePlayer
        v-if="item.lottie === 'success'"
        name="success"
        size="56px"
        :loop="false"
      />
      <BaseIcon v-else :name="iconOf(item)" size="20px" class="toast-icon" />
      <span class="toast-message">{{ item.message }}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="关闭提示"
        @click="dismiss(item.id)"
      >
        <BaseIcon name="close" size="14px" />
      </button>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.toast-host {
  position: fixed;
  top: calc(var(--header-h) + 14px);
  right: 24px;
  z-index: 120;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(360px, calc(100vw - 32px));
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px 12px 16px;
  border: 1px solid var(--line);
  border-left: 4px solid var(--success);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow-md);
  pointer-events: auto;
}

.toast.has-lottie {
  padding-left: 8px;
}

.toast-icon {
  color: var(--success);
}

.toast.is-error {
  border-left-color: var(--danger);
}

.toast.is-error .toast-icon {
  color: var(--danger);
}

.toast.is-info {
  border-left-color: var(--brand);
}

.toast.is-info .toast-icon {
  color: var(--brand);
}

.toast-message {
  flex: 1;
  font-size: 14px;
  line-height: 1.5;
}

.toast-close {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--muted);
  transition: background-color var(--dur-fast), color var(--dur-fast);
}

.toast-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

@media (max-width: 700px) {
  .toast-host {
    top: 14px;
    right: 50%;
    transform: translateX(50%);
  }
}
</style>