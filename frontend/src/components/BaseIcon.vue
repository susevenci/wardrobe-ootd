<script setup>
import { computed } from 'vue'
import { getIcon } from '@/utils/icons'

const props = defineProps({
  /** 图标名（对应 `src/assets/icons/<name>.svg`） */
  name: { type: String, required: true },
  /** 尺寸，任意 CSS 长度；默认跟随字号 */
  size: { type: String, default: '1em' },
})

const markup = computed(() => getIcon(props.name))
</script>

<template>
  <span
    class="app-icon"
    :style="{ width: size, height: size }"
    aria-hidden="true"
    v-html="markup"
  />
</template>

<style scoped>
.app-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  line-height: 1;
  vertical-align: -0.14em;
}

.app-icon :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>