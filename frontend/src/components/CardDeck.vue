<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { buildDeck, clampIndex, stepActive } from '@/utils/outfit-deck'
import { resolveImageUrl } from '@/utils/image'
import BaseIcon from '@/components/BaseIcon.vue'

const SLOT_ICONS = {
  top: 't-shirt',
  bottom: 'trousers',
  shoes: 'shoes',
  accessory: 'handbag',
}

const PEEK = 12
const WHEEL_LOCK_MS = 220

const props = defineProps({
  items: { type: Array, required: true },
  slotKey: { type: String, required: true },
  slotLabel: { type: String, required: true },
  selectedId: { type: [Number, String], default: null },
})
const emit = defineEmits(['move', 'remove', 'select'])

const rootRef = ref(null)
const trackRef = ref(null)

const deck = computed(() => buildDeck({ [props.slotKey]: props.items }, props.slotKey))
const total = computed(() => props.items.length)

// 收态正面默认显示最外层（数组末尾）；展开态从最内层（数组开头）开始读
const active = ref(Math.max(clampIndex(props.items.length - 1, props.items.length), 0))
const expanded = ref(false)

const front = computed(() => deck.value[active.value] || null)
const behind = computed(() => deck.value.filter((_, i) => i !== active.value))

function ghostStyle(card, idx) {
  const depth = behind.value.length - idx
  return {
    transform: `translateX(-${depth * PEEK}px) scale(${1 - depth * 0.045})`,
    opacity: Math.max(0.45, 1 - depth * 0.2),
    zIndex: idx + 1,
  }
}

const stackMargin = computed(() => `${PEEK * Math.max(total.value - 1, 0)}px`)

function scrollToCard(index) {
  const el = trackRef.value
  if (!el) return
  const card = el.querySelectorAll('.slide-card')[index]
  if (!card) return
  const left = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2
  el.scrollLeft = Math.max(left, 0)
}

function goTo(index) {
  if (!total.value) return
  const target = clampIndex(index, total.value)
  active.value = target
  if (expanded.value) scrollToCard(target)
}

function moveBy(delta) {
  if (total.value <= 1) return
  const target = stepActive(active.value, delta, total.value)
  if (target !== active.value) goTo(target)
}

function prev() {
  moveBy(-1)
}

function next() {
  moveBy(1)
}

function toggleExpand() {
  if (!total.value) return
  expanded.value = !expanded.value
  if (expanded.value) {
    active.value = 0
    nextTick(() => {
      if (trackRef.value) trackRef.value.scrollLeft = 0
    })
  } else {
    active.value = total.value - 1
  }
}

function onTrackScroll() {
  const el = trackRef.value
  if (!el || !expanded.value) return
  const cards = el.querySelectorAll('.slide-card')
  if (!cards.length) return
  const center = el.scrollLeft + el.clientWidth / 2
  let best = 0
  let bestDist = Infinity
  cards.forEach((card, i) => {
    const c = card.offsetLeft + card.offsetWidth / 2
    const d = Math.abs(c - center)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  })
  active.value = best
}

// 一次滚轮手势只切一张；冷却期内吞掉同一手势的惯性事件
let lastWheelAt = -Infinity

function onWheel(e) {
  const count = total.value
  if (count <= 1) return
  const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
  if (!raw) return

  if (Date.now() - lastWheelAt < WHEEL_LOCK_MS) {
    e.preventDefault()
    return
  }

  const dir = raw > 0 ? 1 : -1 // 向下/向右为正方向
  // 收态：向下滚 = 往内翻一层（外套→中间层→内搭）；展开态：向下滚 = 向右朝外套方向
  const step = expanded.value ? dir : -dir
  const target = stepActive(active.value, step, count)
  if (target === active.value) return // 到边界不拦截，把滚动交还页面

  e.preventDefault()
  lastWheelAt = Date.now()
  goTo(target)
}

let touchStart = null
function onTouchStart(e) {
  const t = e.touches && e.touches[0]
  if (!t) return
  touchStart = { x: t.clientX, y: t.clientY }
}
function onTouchEnd(e) {
  if (!touchStart) return
  const start = touchStart
  touchStart = null
  const t = e.changedTouches && e.changedTouches[0]
  if (!t) return
  const dx = t.clientX - start.x
  const dy = t.clientY - start.y
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return
  if (dx > 0) prev() // 右滑露出左侧的内层
  else next()
}

watch(
  () => props.items,
  (nextItems = [], prevItems = []) => {
    const count = nextItems.length
    if (count === 0) {
      expanded.value = false
      active.value = 0
      return
    }
    const prevIds = prevItems.map((g) => g.id)
    const nextIds = nextItems.map((g) => g.id)

    // 新加入的衣物追加在末尾 → 立即可见（正面切到刚加的那件）
    if (count > prevIds.length) {
      const addedId = nextIds.find((id) => !prevIds.includes(id))
      if (addedId !== undefined && nextIds.indexOf(addedId) === count - 1) {
        active.value = count - 1
        if (expanded.value) nextTick(() => scrollToCard(active.value))
        return
      }
    }

    // 其余变化（移除、调序）：尽量让原来正面的那件继续留在正面
    const prevActiveId = prevIds[Math.max(clampIndex(active.value, prevIds.length), 0)]
    const found = nextIds.indexOf(prevActiveId)
    active.value = found >= 0 ? found : Math.max(clampIndex(active.value, count), 0)
  },
)

onMounted(() => {
  rootRef.value?.addEventListener('wheel', onWheel, { passive: false })
})
onBeforeUnmount(() => {
  rootRef.value?.removeEventListener('wheel', onWheel)
})
</script>

<template>
  <section
    ref="rootRef"
    class="deck"
    :class="[`deck-${slotKey}`, { 'is-expanded': expanded, 'is-empty': !total }]"
    role="group"
    :aria-label="`${slotLabel}卡组，共 ${total} 层`"
    tabindex="0"
    @keydown.left.prevent="prev"
    @keydown.right.prevent="next"
  >
    <header class="deck-head">
      <span class="deck-title">
        <BaseIcon :name="SLOT_ICONS[slotKey] || 'hanger'" size="16px" />
        <span>{{ slotLabel }}</span>
      </span>
      <span class="deck-count">{{ total }} 件</span>
    </header>

    <div v-if="!total" class="deck-empty">
      <BaseIcon :name="SLOT_ICONS[slotKey] || 'hanger'" size="26px" class="deck-empty-icon" />
      <span class="deck-empty-title">{{ slotLabel }}</span>
      <span class="deck-empty-tip">暂无衣物，从左侧衣柜点选加入</span>
    </div>

    <template v-else>
      <!-- 收态：卡堆（最外层在正面，内层从左侧露边） -->
      <div
        v-if="!expanded"
        class="deck-stack"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <button type="button" class="deck-pill" @click="toggleExpand">
          <BaseIcon name="expand" size="13px" />
          <span>展开 {{ total }}</span>
        </button>
        <div class="deck-stage">
          <div class="deck-stack-cards" :style="{ marginLeft: stackMargin }">
            <div
              v-for="(card, idx) in behind"
              :key="card.id"
              class="deck-card ghost"
              :style="ghostStyle(card, idx)"
              aria-hidden="true"
            >
              <img :src="resolveImageUrl(card.image_url)" alt="" />
            </div>
            <div
              class="deck-card front"
              :class="{ 'is-selected': front.id === selectedId }"
              :style="{ zIndex: total + 1 }"
              @click.stop="emit('select', front.id)"
            >
              <img :src="resolveImageUrl(front.image_url)" :alt="front.name" loading="lazy" />
              <span class="deck-layer-badge">{{ front.layerText }}</span>
              <button
                type="button"
                class="deck-remove"
                :aria-label="`移除${front.name}`"
                @click.stop="emit('remove', front.id)"
              >
                <BaseIcon name="close" size="14px" />
              </button>
            </div>
          </div>
          <template v-if="total > 1">
            <button
              type="button"
              class="deck-arrow prev"
              :disabled="active <= 0"
              aria-label="往内一层"
              @click.stop="prev"
            >
              <BaseIcon name="arrow-left" size="14px" />
            </button>
            <button
              type="button"
              class="deck-arrow next"
              :disabled="active >= total - 1"
              aria-label="往外一层"
              @click.stop="next"
            >
              <BaseIcon name="arrow-right" size="14px" />
            </button>
          </template>
        </div>
      </div>

      <!-- 展开态：内搭 → 中间层 → 外套 的横向吸附卡片列 -->
      <div v-else class="deck-expanded">
        <div class="deck-expanded-head">
          <button type="button" class="deck-pill" @click="toggleExpand">
            <BaseIcon name="close" size="13px" />
            <span>收起</span>
          </button>
          <span class="deck-hint">左右滑动 / 滚轮查看</span>
        </div>
        <div class="deck-stage">
          <div ref="trackRef" class="deck-track" @scroll.passive="onTrackScroll">
            <article
              v-for="(card, i) in deck"
              :key="card.id"
              class="slide-card"
              :class="{ 'is-active': i === active, 'is-selected': card.id === selectedId }"
              @click="emit('select', card.id)"
            >
              <div class="slide-media">
                <img :src="resolveImageUrl(card.image_url)" :alt="card.name" loading="lazy" />
                <span class="slide-layer">{{ card.layerText }}</span>
              </div>
              <div class="slide-info">
                <h4 class="slide-name">{{ card.name }}</h4>
              </div>
              <div class="slide-actions">
                <button
                  type="button"
                  class="slide-btn inner"
                  :disabled="i === 0"
                  @click.stop="emit('move', i, i - 1)"
                >
                  <BaseIcon name="arrow-left" size="13px" />
                  <span>往里一层</span>
                </button>
                <button
                  type="button"
                  class="slide-btn outer"
                  :disabled="i === deck.length - 1"
                  @click.stop="emit('move', i, i + 1)"
                >
                  <span>往外一层</span>
                  <BaseIcon name="arrow-right" size="13px" />
                </button>
                <button type="button" class="slide-btn remove" @click.stop="emit('remove', card.id)">
                  <BaseIcon name="close" size="13px" />
                  <span>移除</span>
                </button>
              </div>
            </article>
          </div>
          <template v-if="total > 1">
            <button
              type="button"
              class="deck-arrow prev"
              :disabled="active <= 0"
              aria-label="往内一层"
              @click.stop="prev"
            >
              <BaseIcon name="arrow-left" size="14px" />
            </button>
            <button
              type="button"
              class="deck-arrow next"
              :disabled="active >= total - 1"
              aria-label="往外一层"
              @click.stop="next"
            >
              <BaseIcon name="arrow-right" size="14px" />
            </button>
          </template>
        </div>
      </div>

      <div v-if="total > 1" class="deck-dots">
        <button
          v-for="(card, i) in deck"
          :key="card.id"
          type="button"
          class="deck-dot"
          :class="{ 'is-active': i === active }"
          :aria-label="`查看第 ${i + 1} 层`"
          :aria-current="i === active ? 'true' : undefined"
          @click="goTo(i)"
        ></button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.deck {
  position: relative;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  padding: 14px 14px 12px;
  outline: none;
  box-shadow: var(--shadow-sm);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.deck:focus-visible {
  border-color: var(--brand);
  box-shadow: var(--focus-ring);
}

.deck.is-expanded {
  grid-column: 1 / -1;
}

.deck-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.deck-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-serif);
  font-weight: 600;
  font-size: 15px;
  color: var(--ink);
}

.deck-title :deep(.app-icon) {
  color: var(--brand);
}

.deck-count {
  font-size: 12px;
  color: var(--muted);
  background: var(--surface-2);
  border: 1px solid var(--line);
  padding: 2px 9px;
  border-radius: var(--radius-pill);
}

.deck-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  aspect-ratio: 4 / 3;
  padding: 12px;
  text-align: center;
  color: var(--muted);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}

.deck-empty-icon {
  color: var(--line-strong);
}

.deck-empty-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--ink-soft);
}

.deck-empty-tip {
  font-size: 12px;
}

.deck-stack {
  display: flex;
  align-items: center;
  gap: 8px;
}

.deck-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  min-height: 32px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  padding: 0 11px;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-soft);
  background: var(--surface-2);
  transition: background 0.15s, color 0.15s;
}

.deck-pill:hover {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.deck-stage {
  position: relative;
  flex: 1;
  min-width: 0;
}

.deck-stack-cards {
  position: relative;
  aspect-ratio: 3 / 4;
}

.deck-card {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-sm);
}

.deck-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: var(--surface-2);
}

.deck-card.ghost {
  pointer-events: none;
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.deck-card.front.is-selected {
  border-color: var(--brand);
  box-shadow: 0 0 0 2px var(--brand-soft);
}

.deck-remove {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface);
  color: var(--danger);
  box-shadow: var(--shadow-sm);
}

.deck-remove:hover {
  background: var(--danger-soft);
}

.deck-layer-badge {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 3px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 600;
  color: var(--brand-strong);
  background: rgba(255, 251, 244, 0.94);
  box-shadow: var(--shadow-sm);
}

.deck-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 40;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface);
  color: var(--ink-soft);
  box-shadow: var(--shadow-sm);
}

.deck-arrow.prev { left: -6px; }
.deck-arrow.next { right: -6px; }
.deck-arrow:hover:not(:disabled) { color: var(--brand); border-color: var(--brand); }
.deck-arrow:disabled { opacity: 0.3; box-shadow: none; }

.deck-dots {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.deck-dot {
  width: 7px;
  height: 7px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--line-strong);
  transition: transform 0.15s, background 0.15s;
}

.deck-dot.is-active {
  background: var(--brand);
  transform: scale(1.25);
}

.deck-expanded-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.deck-hint {
  font-size: 11px;
  color: var(--muted);
}

.deck-track {
  position: relative;
  display: flex;
  gap: 10px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  padding: 2px 2px 8px;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}

.deck-track::-webkit-scrollbar { display: none; }

.slide-card {
  flex: 0 0 68%;
  scroll-snap-align: center;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.slide-card.is-active { border-color: var(--brand); }
.slide-card.is-selected { box-shadow: 0 0 0 2px var(--brand-soft); }

.slide-media {
  position: relative;
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-2);
}

.slide-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.slide-layer {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  font-size: 10px;
  font-weight: 600;
  background: rgba(255, 251, 244, 0.94);
  color: var(--brand-strong);
}

.slide-info { padding: 0 2px; }

.slide-name {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.slide-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.slide-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  padding: 4px 7px;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.slide-btn.remove {
  margin-left: auto;
  background: var(--danger-soft);
  color: var(--danger);
}

.slide-btn:disabled { opacity: 0.3; }

@media (max-width: 700px) {
  .slide-card { flex-basis: 78%; }
}

@media (prefers-reduced-motion: reduce) {
  .deck-track { scroll-behavior: auto; }
  .deck-card.ghost, .deck-pill, .deck-dot, .deck { transition: none; }
}
</style>