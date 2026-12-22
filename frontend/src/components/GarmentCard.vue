<script setup>
import { computed } from 'vue'
import { SLOTS, SEASONS, OCCASIONS, COLOR_LABELS, colorChip } from '@/constants'
import { resolveImageUrl } from '@/utils/image'

const props = defineProps({
  garment: { type: Object, required: true },
  selectable: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
})
const emit = defineEmits(['edit', 'remove', 'toggle'])

const imageSrc = computed(() => resolveImageUrl(props.garment.image_url))

const slotLabel = computed(() => SLOTS.find((s) => s.value === props.garment.slot)?.label || '')
const seasonLabel = computed(() => SEASONS.find((s) => s.value === props.garment.season)?.label || '')
const occasionLabel = computed(() => OCCASIONS.find((o) => o.value === props.garment.occasion)?.label || '')
</script>

<template>
  <article class="card" :class="{ selectable, selected }" @click="selectable && emit('toggle', garment)">
    <div class="thumb">
      <img class="thumb-img" :src="imageSrc" :alt="garment.name" loading="lazy">
      <span class="slot">{{ slotLabel }}</span>
      <span v-if="selectable" class="check" :class="{ on: selected }">{{ selected ? '✓' : '' }}</span>
      <div v-if="!selectable" class="card-actions">
        <button title="编辑" @click.stop="emit('edit', garment)">✎</button>
        <button title="删除" @click.stop="emit('remove', garment)">×</button>
      </div>
    </div>
    <div class="info">
      <h3>{{ garment.name }}</h3>
      <div class="tags">
        <span class="tag"><i class="dot" :style="{ background: colorChip(garment.color) }"></i>{{ COLOR_LABELS[garment.color] || garment.color }}</span>
        <span class="tag">{{ seasonLabel }}</span>
        <span class="tag">{{ occasionLabel }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  background: var(--surface); border: 1px solid var(--line); border-radius: 14px;
  overflow: hidden; transition: transform 0.15s, box-shadow 0.15s;
}
.card.selectable { cursor: pointer; }
.card.selectable:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(60, 40, 25, 0.08); }
.card.selected { border-color: var(--brand); box-shadow: 0 0 0 2px var(--brand-soft); }
.thumb {
  position: relative; aspect-ratio: 3/4; background: var(--brand-soft);
}
.thumb-img {
  display: block; width: 100%; height: 100%; object-fit: contain; padding: 4px;
}
.slot {
  position: absolute; top: 10px; left: 10px; background: rgba(255,255,255,0.9);
  padding: 3px 9px; border-radius: 20px; font-size: 11px; font-weight: 600;
}
.check {
  position: absolute; top: 10px; right: 10px; width: 22px; height: 22px;
  border: 2px solid #fff; border-radius: 50%; background: rgba(0,0,0,0.15);
  color: #fff; display: grid; place-items: center; font-size: 13px;
}
.check.on { background: var(--brand); }
.card-actions { position: absolute; bottom: 8px; right: 8px; display: flex; gap: 6px; }
.card-actions button {
  width: 30px; height: 30px; border: 0; border-radius: 8px;
  background: rgba(255,255,255,0.92); color: var(--ink); font-size: 16px;
}
.info { padding: 12px 14px; }
.info h3 { margin: 0 0 8px; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tags { display: flex; gap: 6px; flex-wrap: wrap; }
.tag {
  display: inline-flex; align-items: center; gap: 4px; font-size: 11px;
  color: var(--muted); background: var(--bg); padding: 3px 7px; border-radius: 6px;
}
.dot { width: 9px; height: 9px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.1); }
</style>
