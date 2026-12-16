<script setup>
import { computed } from 'vue'
import { SLOTS } from '@/constants'
import { countItems } from '@/utils/outfit-board'
import { outermost } from '@/utils/outfit-deck'
import { resolveImageUrl } from '@/utils/image'

const props = defineProps({
  board: { type: Object, required: true },
})
const emit = defineEmits(['expand-all'])

const cells = computed(() =>
  SLOTS.map((s) => ({
    key: s.value,
    label: s.label,
    garment: outermost(props.board, s.value),
    layers: props.board?.[s.value]?.length || 0,
  })),
)

const total = computed(() => countItems(props.board))
</script>

<template>
  <section class="look-card" aria-label="整套搭配预览">
    <div class="look-grid">
      <div
        v-for="c in cells"
        :key="c.key"
        class="look-cell"
        :class="[`cell-${c.key}`, { empty: !c.garment }]"
      >
        <template v-if="c.garment">
          <img :src="resolveImageUrl(c.garment.image_url)" :alt="c.garment.name" loading="lazy" />
          <span class="cell-label">{{ c.label }}</span>
          <span v-if="c.layers > 1" class="cell-layers">×{{ c.layers }} 层</span>
        </template>
        <span v-else class="cell-empty">{{ c.label }}</span>
      </div>
    </div>

    <p v-if="!total" class="look-empty">还没有衣物，从左侧衣柜点选加入，拼出整套搭配</p>
    <button v-if="total" type="button" class="look-pill" @click="emit('expand-all')">
      展开 {{ total }} 件
    </button>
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

.look-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  grid-template-rows: 1.15fr 0.85fr;
  gap: 10px;
  height: 300px;
}
.cell-top { grid-column: 1; grid-row: 1; }
.cell-bottom { grid-column: 2; grid-row: 1; }
.cell-shoes { grid-column: 1; grid-row: 2; }
.cell-accessory { grid-column: 2; grid-row: 2; }

.look-cell {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  background: #f7f4f0;
  border: 1px solid var(--line);
}
.look-cell img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #fff;
}
.look-cell.empty {
  display: grid;
  place-items: center;
  background: var(--brand-soft);
  border-style: dashed;
}
.cell-empty { font-size: 12px; color: var(--muted); opacity: 0.75; }

.cell-label,
.cell-layers {
  position: absolute;
  top: 8px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.cell-label { left: 8px; color: var(--ink); }
.cell-layers { right: 8px; color: var(--brand); }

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

.look-pill {
  position: absolute;
  right: 20px;
  bottom: 20px;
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

@media (max-width: 700px) {
  .look-grid { height: 240px; }
}
@media (prefers-reduced-motion: reduce) {
  .look-pill { transition: none; }
}
</style>