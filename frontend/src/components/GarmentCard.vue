<script setup>
import { computed } from 'vue'
import { SLOTS, SEASONS, OCCASIONS, COLOR_LABELS, colorChip } from '@/constants'
import { resolveImageUrl } from '@/utils/image'
import BaseIcon from '@/components/BaseIcon.vue'

const props = defineProps({
  garment: { type: Object, required: true },
  selectable: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
})
const emit = defineEmits(['edit', 'remove', 'toggle'])

const SLOT_ICONS = {
  top: 't-shirt',
  bottom: 'trousers',
  shoes: 'shoes',
  accessory: 'handbag',
}

const imageSrc = computed(() => resolveImageUrl(props.garment.image_url))
const slotIcon = computed(() => SLOT_ICONS[props.garment.slot] || 'hanger')

const slotLabel = computed(() => SLOTS.find((s) => s.value === props.garment.slot)?.label || '')
const seasonLabel = computed(() => SEASONS.find((s) => s.value === props.garment.season)?.label || '')
const occasionLabel = computed(() => OCCASIONS.find((o) => o.value === props.garment.occasion)?.label || '')

function onKeydown(e) {
  if (!props.selectable) return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('toggle', props.garment)
  }
}
</script>

<template>
  <article
    class="card"
    :class="{ selectable, selected }"
    :tabindex="selectable ? 0 : undefined"
    :role="selectable ? 'button' : undefined"
    :aria-pressed="selectable ? selected : undefined"
    @click="selectable && emit('toggle', garment)"
    @keydown="onKeydown"
  >
    <div class="thumb">
      <img class="thumb-img" :src="imageSrc" :alt="garment.name" loading="lazy" />
      <span class="slot">
        <BaseIcon :name="slotIcon" size="13px" />
        <span>{{ slotLabel }}</span>
      </span>
      <span v-if="selectable" class="check" :class="{ on: selected }">
        <BaseIcon v-if="selected" name="check" size="14px" />
      </span>
      <div v-if="!selectable" class="card-actions">
        <button
          type="button"
          class="card-action"
          :aria-label="`编辑 ${garment.name}`"
          @click.stop="emit('edit', garment)"
        >
          <BaseIcon name="edit" size="16px" />
        </button>
        <button
          type="button"
          class="card-action is-remove"
          :aria-label="`删除 ${garment.name}`"
          @click.stop="emit('remove', garment)"
        >
          <BaseIcon name="trash" size="16px" />
        </button>
      </div>
    </div>
    <div class="info">
      <h3>{{ garment.name }}</h3>
      <div class="tags">
        <span class="tag">
          <i class="dot" :style="{ background: colorChip(garment.color) }"></i>
          {{ COLOR_LABELS[garment.color] || garment.color }}
        </span>
        <span class="tag">{{ seasonLabel }}</span>
        <span class="tag">{{ occasionLabel }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition:
    transform var(--dur-base) var(--ease-out),
    box-shadow var(--dur-base) var(--ease-out),
    border-color var(--dur-base) var(--ease-out);
}

.card.selectable {
  cursor: pointer;
}

.card:hover,
.card:focus-within,
.card.selectable:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
  border-color: var(--line-strong);
}

.card.selected {
  transform: translateY(-4px);
  border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-soft), var(--shadow-md);
}

.thumb {
  position: relative;
  aspect-ratio: 3 / 4;
  background-color: var(--surface-2);
  background-image: repeating-linear-gradient(
    90deg,
    rgba(154, 82, 56, 0.03) 0 1px,
    transparent 1px 4px
  );
}

/* 顶部细木杆与小挂钩 */
.thumb::before {
  content: '';
  position: absolute;
  z-index: 1;
  top: 12px;
  left: 14%;
  right: 14%;
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(90deg, #cdb8a2, #e3d5c4, #cdb8a2);
  opacity: 0.7;
}

.thumb::after {
  content: '';
  position: absolute;
  z-index: 1;
  top: 6px;
  left: 50%;
  width: 7px;
  height: 7px;
  transform: translateX(-50%);
  border: 2px solid var(--line-strong);
  border-bottom: 0;
  border-radius: 50% 50% 0 0;
}

.thumb-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 18px 10px 10px;
  transition: transform var(--dur-base) var(--ease-out);
}

.card:hover .thumb-img,
.card:focus-within .thumb-img {
  transform: scale(1.03);
}

.slot {
  position: absolute;
  z-index: 2;
  top: 24px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: rgba(255, 251, 244, 0.94);
  box-shadow: var(--shadow-sm);
  color: var(--brand-strong);
  font-size: 11px;
  font-weight: 600;
}

.check {
  position: absolute;
  z-index: 2;
  top: 24px;
  right: 10px;
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: 2px solid rgba(255, 251, 244, 0.9);
  border-radius: 50%;
  background: rgba(43, 33, 27, 0.18);
  color: #fff8ee;
  transition:
    background-color var(--dur-fast),
    transform var(--dur-base) var(--ease-spring);
}

.check.on {
  background: var(--brand);
  animation: check-pop 220ms var(--ease-spring);
}

.card-actions {
  position: absolute;
  z-index: 2;
  right: 8px;
  bottom: 8px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transform: translateY(4px);
  transition:
    opacity var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.card:hover .card-actions,
.card:focus-within .card-actions {
  opacity: 1;
  transform: translateY(0);
}

.card-action {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: rgba(255, 251, 244, 0.96);
  color: var(--ink-soft);
  box-shadow: var(--shadow-sm);
  transition:
    background-color var(--dur-fast),
    color var(--dur-fast);
}

.card-action:hover {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.card-action.is-remove:hover {
  background: var(--danger-soft);
  color: var(--danger);
}

.info {
  padding: 12px 14px 14px;
}

.info h3 {
  margin: 0 0 8px;
  font-family: var(--font-serif);
  font-size: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
  background: var(--surface-2);
  border: 1px solid var(--line);
  padding: 2px 8px;
  border-radius: var(--radius-pill);
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid rgba(43, 33, 27, 0.14);
  flex: none;
}

@media (hover: none) {
  .card-actions {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card,
  .card:hover,
  .card:focus-within,
  .card.selectable:hover,
  .thumb-img,
  .card-actions,
  .check {
    transition: none;
    animation: none;
  }
}
</style>