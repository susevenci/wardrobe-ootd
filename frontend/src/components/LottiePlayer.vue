<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import BaseIcon from '@/components/BaseIcon.vue'
import { loadLottieData } from '@/utils/lottie'

const props = defineProps({
  /** 动画名：hanger（循环衣架）/ success（成功勾） */
  name: { type: String, required: true },
  /** 容器尺寸，任意 CSS 长度 */
  size: { type: String, default: '160px' },
  /** 是否循环播放 */
  loop: { type: Boolean, default: true },
  /** 可读标签；为空时整个播放器对辅助技术隐藏 */
  label: { type: String, default: '' },
})

const container = ref(null)
const reducedMotion = ref(false)
const loadFailed = ref(false)
const hasObserver =
  typeof window !== 'undefined' && typeof window.IntersectionObserver === 'function'

let mediaQuery = null
let observer = null
let anim = null
let cancelled = false

const useStatic = computed(
  () => reducedMotion.value || !hasObserver || loadFailed.value,
)
const fallbackIcon = computed(() => (props.name === 'success' ? 'check' : 'hanger'))

function onMotionChange(event) {
  reducedMotion.value = Boolean(event?.matches)
  if (reducedMotion.value) {
    observer?.disconnect()
    anim?.destroy()
    anim = null
  }
}

onMounted(async () => {
  if (typeof window === 'undefined') return

  if (typeof window.matchMedia === 'function') {
    mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion.value = Boolean(mediaQuery.matches)
    mediaQuery.addEventListener?.('change', onMotionChange)
  }

  if (useStatic.value) return

  try {
    // 优先轻量版，若子路径解析失败回退默认入口
    let mod
    try {
      mod = await import('lottie-web/build/player/lottie_light')
    } catch {
      mod = await import('lottie-web')
    }
    if (cancelled || !container.value || useStatic.value) return

    const lottie = mod.default ?? mod
    const animationData = loadLottieData(props.name)
    if (!animationData) {
      loadFailed.value = true
      return
    }

    anim = lottie.loadAnimation({
      container: container.value,
      renderer: 'svg',
      loop: props.loop,
      autoplay: true,
      animationData,
    })

    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry || !anim) return
        if (entry.isIntersecting) anim.play()
        else anim.pause()
      },
      { threshold: 0.15 },
    )
    observer.observe(container.value)
  } catch {
    // jsdom / 无 canvas / 打包异常等环境：安全降级到静态图标
    loadFailed.value = true
    observer?.disconnect()
    anim?.destroy()
    anim = null
  }
})

onBeforeUnmount(() => {
  cancelled = true
  mediaQuery?.removeEventListener?.('change', onMotionChange)
  observer?.disconnect()
  observer = null
  anim?.destroy()
  anim = null
})
</script>

<template>
  <div
    ref="container"
    class="lottie-box"
    :style="{ width: size, height: size }"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  >
    <BaseIcon
      v-if="useStatic"
      class="lottie-fallback"
      :name="fallbackIcon"
      :size="size"
    />
  </div>
</template>

<style scoped>
.lottie-box {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  max-width: 100%;
}

.lottie-box :deep(svg) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.lottie-fallback {
  color: var(--brand);
}
</style>