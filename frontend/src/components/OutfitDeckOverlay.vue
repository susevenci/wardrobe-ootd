<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { buildAllCards, clampIndex, stepActive } from '@/utils/outfit-deck'
import { resolveImageUrl } from '@/utils/image'
import BaseIcon from '@/components/BaseIcon.vue'

const WHEEL_LOCK_MS = 220

const props = defineProps({
  open: { type: Boolean, default: false },
  board: { type: Object, required: true },
})
const emit = defineEmits(['close'])

const cards = computed(() => buildAllCards(props.board))
const active = ref(0)
const trackRef = ref(null)
const dialogRef = ref(null)
let lastWheelAt = -Infinity
let lastFocused = null
let previousOverflow = ''

function scrollToCard(index) {
  const el = trackRef.value
  if (!el) return
  const card = el.querySelectorAll('.ov-card')[index]
  if (!card) return
  const left = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2
  el.scrollLeft = Math.max(left, 0)
}

function goTo(index) {
  const total = cards.value.length
  if (!total) return
  const target = clampIndex(index, total)
  active.value = target
  scrollToCard(target)
}

function moveBy(delta) {
  const total = cards.value.length
  if (total <= 1) return
  const target = stepActive(active.value, delta, total)
  if (target !== active.value) goTo(target)
}

function prev() {
  moveBy(-1)
}

function next() {
  moveBy(1)
}

function onTrackScroll() {
  const el = trackRef.value
  if (!el || !props.open) return
  const cardEls = el.querySelectorAll('.ov-card')
  if (!cardEls.length) return
  const center = el.scrollLeft + el.clientWidth / 2
  let best = 0
  let bestDist = Infinity
  cardEls.forEach((card, i) => {
    const c = card.offsetLeft + card.offsetWidth / 2
    const d = Math.abs(c - center)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  })
  active.value = best
}

function onWheel(e) {
  const total = cards.value.length
  if (total <= 1) return
  const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
  if (!raw) return

  if (Date.now() - lastWheelAt < WHEEL_LOCK_MS) {
    e.preventDefault()
    return
  }

  const dir = raw > 0 ? 1 : -1
  const target = stepActive(active.value, dir, total)
  if (target === active.value) return

  e.preventDefault()
  lastWheelAt = Date.now()
  goTo(target)
}

function onKeydown(e) {
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    next()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    prev()
  } else if (e.key === 'Tab') {
    trapTab(e)
  }
}

function trapTab(e) {
  const root = dialogRef.value
  if (!root) return
  const focusables = root.querySelectorAll(
    'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
  )
  if (!focusables.length) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

function cleanup() {
  if (typeof document !== 'undefined') {
    document.removeEventListener('keydown', onKeydown)
    document.body.style.overflow = previousOverflow
  }
  if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus()
  lastFocused = null
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      active.value = 0
      lastWheelAt = -Infinity
      if (typeof document !== 'undefined') {
        lastFocused = document.activeElement
        previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        document.addEventListener('keydown', onKeydown)
      }
      nextTick(() => {
        if (trackRef.value) trackRef.value.scrollLeft = 0
        dialogRef.value?.focus()
      })
    } else {
      cleanup()
    }
  },
  { immediate: true },
)

watch(
  () => cards.value.length,
  (len) => {
    if (!len) active.value = 0
    else active.value = Math.max(clampIndex(active.value, len), 0)
  },
)

onBeforeUnmount(() => {
  if (props.open) cleanup()
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="ov-backdrop" @click.self="emit('close')">
      <div
        ref="dialogRef"
        class="ov-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="整套搭配"
        tabindex="-1"
      >
        <header class="ov-head">
          <div>
            <span class="ov-eyebrow">THE FULL LOOK</span>
            <h2 class="ov-title">整套搭配 · {{ cards.length }} 件</h2>
            <p class="ov-sub">滑动或滚轮查看整套衣服</p>
          </div>
          <button type="button" class="ov-close" aria-label="关闭" @click="emit('close')">
            <BaseIcon name="close" size="18px" />
          </button>
        </header>

        <div class="ov-stage">
          <button
            v-if="cards.length > 1"
            type="button"
            class="ov-arrow prev"
            :disabled="active <= 0"
            aria-label="上一件"
            @click="prev"
          >
            <BaseIcon name="arrow-left" size="18px" />
          </button>

          <div ref="trackRef" class="ov-track" @scroll.passive="onTrackScroll" @wheel="onWheel">
            <article
              v-for="(c, i) in cards"
              :key="c.key"
              class="ov-card"
              :class="{ 'is-active': i === active }"
            >
              <div class="ov-media">
                <img :src="resolveImageUrl(c.image_url)" :alt="c.name" loading="lazy" />
                <span class="ov-badge">{{ c.badge }}</span>
              </div>
              <h3 class="ov-name">{{ c.name }}</h3>
            </article>
          </div>

          <button
            v-if="cards.length > 1"
            type="button"
            class="ov-arrow next"
            :disabled="active >= cards.length - 1"
            aria-label="下一件"
            @click="next"
          >
            <BaseIcon name="arrow-right" size="18px" />
          </button>
        </div>

        <footer class="ov-foot">
          <span class="ov-counter">{{ cards.length ? active + 1 : 0 }} / {{ cards.length }}</span>
          <div v-if="cards.length > 1" class="ov-dots">
            <button
              v-for="(c, i) in cards"
              :key="c.key"
              type="button"
              class="ov-dot"
              :class="{ 'is-active': i === active }"
              :aria-label="`查看第 ${i + 1} 件：${c.name}`"
              :aria-current="i === active ? 'true' : undefined"
              @click="goTo(i)"
            ></button>
          </div>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.ov-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(43, 33, 27, 0.48);
  backdrop-filter: blur(6px);
  animation: backdrop-in 180ms ease-out;
}

.ov-dialog {
  display: flex;
  flex-direction: column;
  width: min(880px, 100%);
  max-height: calc(100vh - 40px);
  padding: 22px 24px 14px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  outline: none;
  animation: modal-in 280ms var(--ease-spring);
}

.ov-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--line-strong);
}

.ov-eyebrow {
  display: inline-block;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.ov-title {
  margin: 4px 0 4px;
  font-family: var(--font-serif);
  font-size: 20px;
}

.ov-sub { margin: 0; font-size: 12px; color: var(--muted); }

.ov-close {
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--ink-soft);
  display: grid;
  place-items: center;
  padding: 0;
}

.ov-close:hover {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.ov-stage { display: flex; align-items: center; gap: 8px; min-height: 0; }
.ov-track {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 14px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  padding: 4px 2px 12px;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}
.ov-track::-webkit-scrollbar { display: none; }

.ov-card {
  flex: 0 0 230px;
  scroll-snap-align: center;
  padding: 10px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.ov-card.is-active { border-color: var(--brand); }
.ov-media { position: relative; aspect-ratio: 3 / 4; border-radius: var(--radius-md); overflow: hidden; background: var(--surface-2); }
.ov-media img { display: block; width: 100%; height: 100%; object-fit: contain; }
.ov-badge {
  position: absolute; left: 8px; top: 8px; padding: 3px 9px; border-radius: var(--radius-pill);
  font-size: 11px; font-weight: 600; background: rgba(255, 251, 244, 0.94);
  color: var(--brand-strong);
  box-shadow: var(--shadow-sm);
}
.ov-name {
  margin: 10px 2px 2px;
  font-family: var(--font-serif);
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ov-arrow {
  flex: none;
  display: grid; place-items: center; width: 36px; height: 36px; padding: 0;
  border: 1px solid var(--line); border-radius: 50%;
  background: var(--surface); color: var(--ink-soft);
  box-shadow: var(--shadow-sm);
}

.ov-arrow:hover:not(:disabled) {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.ov-arrow:disabled { opacity: 0.3; box-shadow: none; }

.ov-foot { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 8px; }
.ov-counter { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.ov-dots { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.ov-dot {
  width: 7px; height: 7px; padding: 0; border: 0; border-radius: 50%;
  background: var(--line-strong); transition: transform 0.15s, background 0.15s;
}
.ov-dot.is-active { background: var(--brand); transform: scale(1.25); }

@media (max-width: 600px) {
  .ov-backdrop { padding: 10px; }
  .ov-dialog { padding: 14px 12px 10px; border-radius: 18px; }
  .ov-card { flex-basis: 72%; }
  .ov-arrow { width: 30px; height: 30px; }
}
@media (prefers-reduced-motion: reduce) {
  .ov-track { scroll-behavior: auto; }
  .ov-dot { transition: none; }
  .ov-backdrop, .ov-dialog { animation: none; }
}
</style>