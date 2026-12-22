<script setup>
import { computed, ref, onBeforeUnmount } from 'vue'
import { resolveBoardItems, SLOT_BOXES, STAGE, moveLayout, scaleLayout } from '@/utils/outfit-layout'
import { composeOutfit } from '@/utils/outfit-compose'
import { resolveImageUrl } from '@/utils/image'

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
  emitLayout(scaleLayout(selected.value.layout, 1 / 1.1))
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
      <button type="button" class="stage-reset-all" @click="emit('reset-all-layout')">自动排版全部</button>
      <button type="button" class="stage-download" @click="download">下载整套图</button>
      <button type="button" class="stage-expand" @click="emit('expand-all')">展开 {{ items.length }} 件</button>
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

      <div v-if="!items.length" class="stage-empty">还没有衣物，从左侧衣柜点选加入，拼出整套搭配</div>
    </div>

    <div v-if="selected" class="stage-toolbar">
      <span class="toolbar-name">{{ selected.name }}</span>
      <div class="toolbar-actions">
        <button type="button" class="act-flip" @click="flip">翻转</button>
        <button type="button" class="act-zoom-in" @click="zoomIn">放大</button>
        <button type="button" class="act-zoom-out" @click="zoomOut">缩小</button>
        <button type="button" class="act-inner" :disabled="innerDisabled" @click="moveInner">内一层</button>
        <button type="button" class="act-outer" :disabled="outerDisabled" @click="moveOuter">外一层</button>
        <button type="button" class="act-reset" @click="resetSelected">重置单件</button>
        <button type="button" class="act-delete" @click="removeSelected">移除</button>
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
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  transition: background 0.15s, transform 0.15s;
}
.stage-expand {
  color: var(--brand);
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 4px 12px rgba(60, 40, 25, 0.14);
}
.stage-reset-all:hover,
.stage-download:hover,
.stage-expand:hover {
  background: var(--brand-soft);
}
.stage-expand:hover {
  transform: translateY(-1px);
}

.stage {
  position: relative;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: 18px;
  background: linear-gradient(180deg, #f8f4ee, #f1eae2);
  touch-action: none;
  outline: none;
}

.stage-item {
  position: absolute;
  transform: translate(-50%, -50%);
  touch-action: none;
  cursor: grab;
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
  border: 3px solid #fff;
  cursor: nwse-resize;
}

.stage-empty {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  margin: 0;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
  pointer-events: none;
}

.stage-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
}
.toolbar-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.toolbar-actions button {
  padding: 6px 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, transform 0.15s;
}
.toolbar-actions button:hover:not(:disabled) {
  background: var(--brand-soft);
}
.toolbar-actions button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.toolbar-actions .act-delete {
  color: #b5453b;
}
.toolbar-actions .act-delete:hover:not(:disabled) {
  background: #fbeceb;
}

@media (prefers-reduced-motion: reduce) {
  .stage-reset-all,
  .stage-download,
  .stage-expand,
  .toolbar-actions button {
    transition: none;
  }
}
</style>
