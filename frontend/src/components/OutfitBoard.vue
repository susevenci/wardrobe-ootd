<script setup>
import { computed } from 'vue'
import { SLOTS as SLOT_KEYS } from '@/utils/outfit-board'
import { SLOTS, COLOR_LABELS, colorChip } from '@/constants'
import { resolveImageUrl } from '@/utils/image'

const props = defineProps({
  board: { type: Object, required: true },
})
const emit = defineEmits(['move', 'remove'])

const slotMeta = (key) => SLOTS.find((s) => s.value === key)
const count = (slot) => props.board[slot].length

function move(slot, index, delta) {
  emit('move', slot, index, index + delta)
}
</script>

<template>
  <div class="board">
    <div v-for="key in SLOT_KEYS" :key="key" class="slot" :class="`slot-${key}`">
      <div class="slot-head">
        <span class="slot-name">{{ slotMeta(key).label }}</span>
        <span class="slot-count">{{ count(key) }} 件</span>
      </div>

      <div v-if="!count(key)" class="slot-empty">从此部位添加衣物</div>

      <div v-else class="stack">
        <div
          v-for="(g, index) in board[key]"
          :key="g.id"
          class="layer"
          :style="{ zIndex: index + 1, left: `${index * 16}px`, top: `${index * 10}px` }"
          :title="`${g.name} · 第 ${index + 1} 层`"
        >
          <div class="layer-img" :style="{ backgroundImage: `url('${resolveImageUrl(g.image_url)}')` }"></div>
          <span class="layer-badge">{{ index + 1 }}</span>
          <div class="layer-ctrl">
            <button title="下移一层" :disabled="index === count(key) - 1" @click="move(key, index, 1)">↓</button>
            <button title="上移一层" :disabled="index === 0" @click="move(key, index, -1)">↑</button>
            <button title="移除" @click="emit('remove', key, g.id)">×</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
.slot {
  min-height: 200px; background: var(--surface); border: 1px solid var(--line);
  border-radius: 14px; padding: 14px;
}
.slot-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.slot-name { font-weight: 700; font-size: 15px; }
.slot-count { font-size: 12px; color: var(--muted); background: var(--bg); padding: 3px 9px; border-radius: 12px; }
.slot-empty {
  display: grid; place-items: center; height: 140px; color: var(--muted);
  font-size: 13px; border: 1px dashed var(--line); border-radius: 10px;
}
.stack { position: relative; height: 150px; padding-left: 48px; }
.layer {
  position: absolute; width: 100px; height: 130px;
  transition: left 0.18s, top 0.18s;
}
.layer-img {
  width: 100%; height: 100%; border-radius: 10px; border: 2px solid #fff;
  box-shadow: 0 4px 12px rgba(0,0,0,0.12); background: var(--brand-soft) center/cover no-repeat;
}
.layer-badge {
  position: absolute; top: -6px; left: -6px; width: 22px; height: 22px;
  border-radius: 50%; background: var(--brand); color: #fff; font-size: 11px;
  display: grid; place-items: center; font-weight: 700;
}
.layer-ctrl { position: absolute; right: -8px; bottom: -8px; display: flex; gap: 2px; opacity: 0; transition: opacity 0.15s; }
.layer:hover .layer-ctrl { opacity: 1; }
.layer-ctrl button {
  width: 24px; height: 24px; border: 0; border-radius: 6px;
  background: var(--ink); color: #fff; font-size: 12px;
}
.layer-ctrl button:disabled { opacity: 0.35; }
@media (max-width: 700px) { .board { grid-template-columns: 1fr; } }
</style>
