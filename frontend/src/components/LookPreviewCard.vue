<script setup>
import { computed, ref } from 'vue'
import { SLOTS } from '@/constants'
import { countItems } from '@/utils/outfit-board'
import OutfitLookCanvas from '@/components/OutfitLookCanvas.vue'

const props = defineProps({
  board: { type: Object, required: true },
  name: { type: String, default: '我的搭配' },
})
const emit = defineEmits(['expand-all'])

const lookRef = ref(null)
const total = computed(() => countItems(props.board))

const layerBadges = computed(() =>
  SLOTS
    .map((s) => ({ key: s.value, label: s.label, count: props.board?.[s.value]?.length || 0 }))
    .filter((x) => x.count > 1)
    .map((x) => ({ ...x, text: `${x.label} ×${x.count} 层` })),
)

async function download() {
  const blob = await lookRef.value?.toBlob?.()
  if (!blob) return
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `搭配-${props.name || '我的搭配'}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => {
    try { URL.revokeObjectURL(url) } catch { /* ignore */ }
  }, 1000)
}
</script>

<template>
  <section class="look-card" aria-label="整套搭配预览">
    <div class="look-stage">
      <OutfitLookCanvas v-if="total" ref="lookRef" :board="board" />
      <div v-else class="look-placeholder"></div>

      <div v-if="layerBadges.length" class="layer-badges">
        <span v-for="b in layerBadges" :key="b.key" class="layer-badge">{{ b.text }}</span>
      </div>

      <p v-if="!total" class="look-empty">还没有衣物，从左侧衣柜点选加入，拼出整套搭配</p>
    </div>

    <div v-if="total" class="look-actions">
      <button type="button" class="look-download" @click="download">下载整套图</button>
      <button type="button" class="look-pill" @click="emit('expand-all')">展开 {{ total }} 件</button>
    </div>
  </section>
</template>

<style scoped>
.look-card {
  position: relative;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  box-shadow: 0 8px 22px rgba(60, 40, 25, 0.06);
}

.look-stage { position: relative; }
.look-placeholder {
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 14px;
  background: var(--brand-soft);
  border: 1px dashed var(--line);
}

.layer-badges {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.layer-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--brand);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.look-empty {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 16px;
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: var(--muted);
  pointer-events: none;
}

.look-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 10px;
}
.look-download {
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 7px 14px;
  background: #fff;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  transition: background 0.15s;
}
.look-download:hover { background: var(--brand-soft); }

.look-pill {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  color: var(--brand);
  font-size: 12px;
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(60, 40, 25, 0.14);
  transition: background 0.15s, transform 0.15s;
}
.look-pill:hover { background: var(--brand-soft); transform: translateY(-1px); }

@media (prefers-reduced-motion: reduce) {
  .look-pill, .look-download { transition: none; }
}
</style>