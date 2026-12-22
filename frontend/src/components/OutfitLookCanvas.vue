<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { composeOutfit } from '@/utils/outfit-compose'
import { resolveImageUrl } from '@/utils/image'

const props = defineProps({
  board: { type: Object, required: true },
  width: { type: Number, default: 750 },
  height: { type: Number, default: 1000 },
})

const canvasRef = ref(null)
let timer = null
let token = 0

function boardSignature(board) {
  return ['top', 'bottom', 'shoes', 'accessory']
    .map((slot) => {
      const list = board?.[slot] || []
      return `${list.length}:${list.map((it) => `${it.id}:${it.image_url}:${JSON.stringify(it.layout ?? null)}`).join(',')}`
    })
    .join('|')
}

async function render() {
  const el = canvasRef.value
  if (!el || typeof el.getContext !== 'function') return
  let ctx
  try {
    ctx = el.getContext('2d')
  } catch {
    return
  }
  if (!ctx) return

  const my = ++token
  try {
    const { canvas } = await composeOutfit(props.board, {
      width: props.width,
      height: props.height,
      resolveUrl: resolveImageUrl,
    })
    if (my !== token || !canvasRef.value || !canvas) return
    const targetCtx = canvasRef.value.getContext('2d')
    if (!targetCtx) return
    targetCtx.clearRect(0, 0, props.width, props.height)
    targetCtx.drawImage(canvas, 0, 0, props.width, props.height)
  } catch {
    // 渲染失败保持上一帧
  }
}

watch(
  () => `${props.width}x${props.height}|${boardSignature(props.board)}`,
  () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      render()
    }, 60)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
  timer = null
  token++
})

function toBlob() {
  return new Promise((resolve) => {
    const el = canvasRef.value
    if (!el || typeof el.toBlob !== 'function') {
      resolve(null)
      return
    }
    try {
      el.toBlob((blob) => resolve(blob || null), 'image/png')
    } catch {
      resolve(null)
    }
  })
}

defineExpose({ toBlob, render })
</script>

<template>
  <canvas ref="canvasRef" class="look-canvas" :width="width" :height="height"></canvas>
</template>

<style scoped>
.look-canvas {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 14px;
}
</style>