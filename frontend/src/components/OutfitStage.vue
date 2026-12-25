<script setup>
import { computed, ref, onBeforeUnmount } from 'vue'
import { resolveBoardItems, SLOT_BOXES, STAGE, moveLayout, scaleLayout } from '@/utils/outfit-layout'
import { composeOutfit } from '@/utils/outfit-compose'
import { resolveImageUrl } from '@/utils/image'
import BaseIcon from '@/components/BaseIcon.vue'

const props = defineProps({
  board: { type: Object, required: true },
  name: { type: String, default: '我的搭配' },
  selectedId: { type: [Number, String], default: null },
})
const emit = defineEmits([
  'update:selectedId',
  'update-layout',
  'remove',
  'move',
  'reset-layout',
  'reset-all-layout',
  'expand-all',
])

const BOARD_SLOTS = ['top', 'bottom', 'shoes', 'accessory']

const stageRef = ref(null)
// DOM 按部位顺序渲染，视觉叠放仍沿用 resolveBoardItems 的绘制 z 序
const items = computed(() => {
  const grouped = {}
  for (const it of resolveBoardItems(props.board)) {
    if (!grouped[it.slot]) grouped[it.slot] = []
    grouped[it.slot].push(it)
  }
  return BOARD_SLOTS.flatMap((slot) => grouped[slot] || [])
})
const selected = computed(() => items.value.find((it) => it.id === props.selectedId) || null)

const selectedIndex = computed(() => {
  if (!selected.value) return -1
  const list = props.board?.[selected.value.slot]
  return Array.isArray(list) ? list.findIndex((it) => it && it.id === selected.value.id) : -1
})
const innerDisabled = computed(() => selectedIndex.value <= 0)
const outerDisabled = computed(() => {
  const list = props.board?.[selected.value?.slot]
  return selectedIndex.value < 0 || selectedIndex.value >= (Array.isArray(list) ? list.length - 1 : 0)
})

const pct = (n) => `${n * 100}%`

function itemStyle(item) {
  const box = SLOT_BOXES[item.slot] || SLOT_BOXES.top
  const layout = item.layout
  return {
    left: pct(layout.x / STAGE.W),
    top: pct(layout.y / STAGE.H),
    width: pct((box.w * layout.scale) / STAGE.W),
    height: pct((box.h * layout.scale) / STAGE.H),
    zIndex: item.z,
  }
}

function select(id) {
  emit('update:selectedId', id)
}

let drag = null

function itemCenter(e, rect, layout) {
  return {
    x: e.clientX - (rect.left + (layout.x / STAGE.W) * rect.width),
    y: e.clientY - (rect.top + (layout.y / STAGE.H) * rect.height),
  }
}

function startDrag(type, e, item) {
  const stage = stageRef.value
  const rect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: STAGE.W, height: STAGE.H }
  const center = itemCenter(e, rect, item.layout)
  drag = {
    type,
    pointerId: e.pointerId,
    slot: item.slot,
    garmentId: item.id,
    startX: e.clientX,
    startY: e.clientY,
    startLayout: item.layout,
    rect,
    startDist: Math.hypot(center.x, center.y),
  }
  stage?.setPointerCapture?.(e.pointerId)
}

function beginMove(e, item) {
  startDrag('move', e, item)
}

function beginScale(e, item) {
  startDrag('scale', e, item)
}

function onItemPointerDown(e, item) {
  select(item.id)
  beginMove(e, item)
}

function onPointerMove(e) {
  if (!drag || (drag.pointerId !== undefined && e.pointerId !== drag.pointerId)) return
  const { type, startLayout, rect, startX, startY, startDist } = drag
  let next
  if (type === 'move') {
    next = moveLayout(startLayout, ((e.clientX - startX) / rect.width) * STAGE.W, ((e.clientY - startY) / rect.height) * STAGE.H)
  } else {
    if (startDist < 2) return
    const center = itemCenter(e, rect, startLayout)
    next = scaleLayout(startLayout, Math.hypot(center.x, center.y) / startDist)
  }
  emit('update-layout', drag.slot, drag.garmentId, next)
}

function onPointerEnd(e) {
  if (!drag) return
  if (e && drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return
  const { pointerId } = drag
  drag = null
  stageRef.value?.releasePointerCapture?.(pointerId)
}

onBeforeUnmount(() => {
  if (drag) stageRef.value?.releasePointerCapture?.(drag.pointerId)
  drag = null
})

function emitLayout(next) {
  if (!selected.value) return
  emit('update-layout', selected.value.slot, selected.value.id, next)
}

let lastRemoveEvent = null
function removeSelected(e) {
  if (!selected.value) return
  // Vue 的 .delete 与 .backspace 都会匹配 Backspace，同一次按键只发出一次 remove
  if (e && e === lastRemoveEvent) return
  lastRemoveEvent = e || null
  emit('remove', selected.value.slot, selected.value.id)
  select(null)
}

function nudge(dx, dy) {
  if (!selected.value) return
  emitLayout(moveLayout(selected.value.layout, dx, dy))
}

function flip() {
  if (!selected.value) return
  emitLayout({ ...selected.value.layout, flipH: !selected.value.layout.flipH })
}

function zoomIn() {
  if (!selected.value) return
  emitLayout(scaleLayout(selected.value.layout, 1.1))
}

function zoomOut() {
  if (!selected.value) return
  emitLayout(scaleLayout(selected.value.layout, 0.9))
}

function moveInner() {
  if (innerDisabled.value) return
  emit('move', selected.value.slot, selectedIndex.value, selectedIndex.value - 1)
}

function moveOuter() {
  if (outerDisabled.value) return
  emit('move', selected.value.slot, selectedIndex.value, selectedIndex.value + 1)
}

function resetSelected() {
  if (!selected.value) return
  emit('reset-layout', selected.value.slot, selected.value.id)
}

async function toBlob() {
  try {
    const { canvas } = await composeOutfit(props.board, {
      width: 750,
      height: 1000,
      resolveUrl: resolveImageUrl,
    })
    if (!canvas || typeof canvas.toBlob !== 'function') return null
    return await new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob || null), 'image/png')
      } catch {
        resolve(null)
      }
    })
  } catch {
    return null
  }
}

async function download() {
  const blob = await toBlob()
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

defineExpose({ toBlob })
</script>

<template>
  <section class="outfit-stage-wrap" aria-label="自由搭配画布">
    <div v-if="items.length" class="stage-actions">
      <button type="button" class="stage-reset-all" @click="emit('reset-all-layout')">
        <BaseIcon name="refresh" size="15px" />
        <span>自动排版全部</span>
      </button>
      <button type="button" class="stage-download" @click="download">
        <BaseIcon name="download" size="15px" />
        <span>下载整套图</span>
      </button>
      <button type="button" class="stage-expand" @click="emit('expand-all')">
        <BaseIcon name="expand" size="15px" />
        <span>展开 {{ items.length }} 件</span>
      </button>
    </div>

    <div
      ref="stageRef"
      class="stage"
      tabindex="0"
      @pointerdown.self="select(null)"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
      @keydown.delete.prevent="removeSelected"
      @keydown.backspace.prevent="removeSelected"
      @keydown.escape="select(null)"
      @keydown.left.prevent="nudge(-4, 0)"
      @keydown.right.prevent="nudge(4, 0)"
      @keydown.up.prevent="nudge(0, -4)"
      @keydown.down.prevent="nudge(0, 4)"
    >
      <div
        v-for="item in items"
        :key="`${item.slot}-${item.id}`"
        class="stage-item"
        :class="{ 'is-selected': item.id === selectedId }"
        :style="itemStyle(item)"
        @pointerdown.stop="onItemPointerDown($event, item)"
        @click.stop="select(item.id)"
      >
        <img
          :src="resolveImageUrl(item.image_url)"
          :alt="item.name || ''"
          draggable="false"
          :style="{ transform: item.layout.flipH ? 'scaleX(-1)' : 'none' }"
        />
        <button
          v-if="item.id === selectedId"
          type="button"
          class="scale-handle"
          aria-label="拖拽缩放"
          @pointerdown.stop="beginScale($event, item)"
        ></button>
      </div>

      <div v-if="!items.length" class="stage-empty">
        <span class="stage-empty-icon" aria-hidden="true"><BaseIcon name="hanger" size="40px" /></span>
        <span>还没有衣物，从左侧衣柜点选加入，拼出整套搭配</span>
      </div>
    </div>

    <div v-if="selected" class="stage-toolbar">
      <span class="toolbar-name"><BaseIcon name="move" size="15px" />{{ selected.name }}</span>
      <div class="toolbar-actions">
        <button type="button" class="act-flip" @click="flip">
          <BaseIcon name="repeat" size="14px" /><span>翻转</span>
        </button>
        <button type="button" class="act-zoom-in" @click="zoomIn">
          <BaseIcon name="zoom-in" size="14px" /><span>放大</span>
        </button>
        <button type="button" class="act-zoom-out" @click="zoomOut">
          <BaseIcon name="zoom-out" size="14px" /><span>缩小</span>
        </button>
        <button type="button" class="act-inner" :disabled="innerDisabled" @click="moveInner">
          <BaseIcon name="layers" size="14px" /><span>内一层</span>
        </button>
        <button type="button" class="act-outer" :disabled="outerDisabled" @click="moveOuter">
          <BaseIcon name="layers" size="14px" /><span>外一层</span>
        </button>
        <button type="button" class="act-reset" @click="resetSelected">
          <BaseIcon name="refresh" size="14px" /><span>重置单件</span>
        </button>
        <button type="button" class="act-delete" @click="removeSelected">
          <BaseIcon name="trash" size="14px" /><span>移除</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.outfit-stage-wrap {
  margin-bottom: 16px;
}

.stage-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.stage-reset-all,
.stage-download,
.stage-expand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 600;
  box-shadow: var(--shadow-sm);
  transition: background 0.15s, transform 0.15s;
}

.stage-expand {
  color: var(--brand-strong);
  border-color: var(--line-strong);
}

.stage-reset-all:hover,
.stage-download:hover,
.stage-expand:hover {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.stage-expand:hover {
  transform: translateY(-1px);
}

/* 裁缝台：细网格 + 虚线内框 + 四角裁缝标记 */
.stage {
  position: relative;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  background-color: var(--surface-2);
  background-image:
    linear-gradient(rgba(154, 82, 56, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(154, 82, 56, 0.05) 1px, transparent 1px);
  background-size: 24px 24px;
  touch-action: none;
  outline: none;
  box-shadow: var(--shadow-sm);
}

.stage::before {
  content: '';
  position: absolute;
  inset: 14px;
  border: 1px dashed var(--line-strong);
  border-radius: 12px;
  pointer-events: none;
}

.stage::after {
  content: '';
  position: absolute;
  inset: 6px;
  border: 2px solid transparent;
  border-image: linear-gradient(
      90deg,
      var(--brand) 0 12px,
      transparent 12px calc(100% - 12px),
      var(--brand) calc(100% - 12px)
    )
    1;
  opacity: 0.35;
  pointer-events: none;
}

.stage-item {
  position: absolute;
  transform: translate(-50%, -50%);
  touch-action: none;
  cursor: grab;
  animation: stage-item-in 320ms var(--ease-out) backwards;
}

.stage-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
  filter: drop-shadow(0 8px 14px rgba(60, 40, 25, 0.14));
}

.stage-item.is-selected {
  outline: 2px dashed var(--brand);
  outline-offset: 4px;
  border-radius: 10px;
}

.scale-handle {
  position: absolute;
  right: -10px;
  bottom: -10px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--brand);
  border: 3px solid #fff8ee;
  box-shadow: var(--shadow-sm);
  cursor: nwse-resize;
}

.stage-empty {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: 0;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
  pointer-events: none;
}

.stage-empty-icon {
  width: 80px;
  height: 80px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
}

.stage-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
  padding: 10px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  animation: slide-up-soft var(--dur-base) var(--ease-out);
}

.toolbar-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-serif);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.toolbar-actions button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--surface-2);
  color: var(--ink-soft);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.toolbar-actions button:hover:not(:disabled) {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.toolbar-actions button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.toolbar-actions .act-delete {
  color: var(--danger);
}

.toolbar-actions .act-delete:hover:not(:disabled) {
  background: var(--danger-soft);
  color: var(--danger);
}

@keyframes stage-item-in {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage-reset-all,
  .stage-download,
  .stage-expand,
  .toolbar-actions button {
    transition: none;
  }

  .stage-item,
  .stage-toolbar {
    animation: none;
  }
}
</style>
