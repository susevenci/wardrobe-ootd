<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { recommendApi } from '@/api/recommend'
import { SEASONS, OCCASIONS, colorChip } from '@/constants'
import OutfitLookCanvas from '@/components/OutfitLookCanvas.vue'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import { boardFromItems } from '@/utils/outfit-compose'

const router = useRouter()
const season = ref(currentSeason())
const occasion = ref('all')
const outfits = ref([])
const loading = ref(false)
const error = ref('')
const generated = ref(false)
const isShuffling = ref(false)

let shuffleTimer = null

function currentSeason() {
  const m = new Date().getMonth() + 1
  if (m >= 3 && m <= 5) return 'spring'
  if (m >= 6 && m <= 8) return 'summer'
  if (m >= 9 && m <= 11) return 'autumn'
  return 'winter'
}

function reducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

onMounted(generate)
onBeforeUnmount(() => clearTimeout(shuffleTimer))

async function generate() {
  loading.value = true
  error.value = ''
  if (generated.value && !reducedMotion()) {
    clearTimeout(shuffleTimer)
    isShuffling.value = true
    shuffleTimer = setTimeout(() => { isShuffling.value = false }, 120)
  }
  try {
    const res = await recommendApi.generate({
      season: season.value,
      occasion: occasion.value,
      count: 3,
    })
    outfits.value = res.data
    generated.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

function loadToBoard(outfit) {
  sessionStorage.setItem('wardrobe_pending_outfit', JSON.stringify(outfit))
  router.push({ name: 'outfit', query: { fromRecommend: '1' } })
}

const lookNo = (i) => `LOOK ${String(i + 1).padStart(2, '0')}`
const paletteOf = (items) => {
  const seen = new Set()
  return (items || [])
    .map((it) => it.color)
    .filter((c) => c && !seen.has(c) && seen.add(c))
}
</script>

<template>
  <div>
    <PageHeader
      eyebrow="DAILY EDIT"
      title="今日推荐"
      subtitle="根据你的衣柜和标签规则，生成可穿的搭配"
    />

    <section class="controls card-surface" aria-label="推荐条件">
      <div class="field field-with-icon">
        <BaseIcon name="date" size="17px" />
        <select v-model="season" aria-label="季节">
          <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </div>
      <div class="field field-with-icon">
        <BaseIcon name="star" size="17px" />
        <select v-model="occasion" aria-label="场合">
          <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>
      <button type="button" class="btn" :disabled="loading" @click="generate">
        <BaseIcon name="refresh" size="17px" :class="{ spin: loading }" />
        <span>{{ loading ? '生成中…' : '换一批' }}</span>
      </button>
      <span class="controls-hint">按当前衣柜实时生成 · 不保存</span>
    </section>

    <p v-if="error" class="notice is-error">
      <BaseIcon name="warning" size="16px" />
      <span>{{ error }}</span>
      <button type="button" class="btn-link retry-btn" @click="generate">
        <BaseIcon name="refresh" size="15px" />
        <span>重试</span>
      </button>
    </p>

    <div v-if="loading" class="grid" aria-busy="true" aria-label="正在为你挑选">
      <div v-for="i in 3" :key="i" class="skeleton-card card-surface">
        <div class="skeleton skeleton-preview" />
        <div class="skeleton skeleton-line" />
        <div class="skeleton skeleton-line short" />
      </div>
      <p class="loading-note">
        <BaseIcon name="magic-wand" size="16px" />
        <span>正在为你挑选…</span>
      </p>
    </div>

    <EmptyState
      v-else-if="generated && !outfits.length"
      icon="magic-wand"
      title="暂没有符合条件的搭配，先去衣柜补充衣物吧"
      description="换个季节或场合，或先为衣柜添加更多单品。"
    >
      <router-link to="/wardrobe" class="btn">
        <BaseIcon name="arrow-right" size="17px" />
        <span>去衣柜</span>
      </router-link>
    </EmptyState>

    <div v-else class="grid" :class="{ 'is-shuffling': isShuffling }">
      <article
        v-for="(o, idx) in outfits"
        :key="`${o.name}-${idx}`"
        class="look-card card-surface"
        :style="{ '--i': idx * 2 }"
      >
        <div class="preview">
          <div class="canvas-frame">
            <OutfitLookCanvas :board="boardFromItems(o.items)" :width="360" :height="480" />
          </div>
          <span class="look-no">{{ lookNo(idx) }}</span>
          <span class="item-count">
            <BaseIcon name="layers" size="13px" />
            <span>{{ o.items.length }} 件</span>
          </span>
        </div>
        <div class="info">
          <div class="title-row">
            <h3>{{ o.name }}</h3>
            <div class="swatches">
              <i v-for="c in paletteOf(o.items)" :key="c" class="dot" :style="{ background: colorChip(c) }" />
            </div>
          </div>
          <div class="layers">
            <span v-for="it in o.items" :key="it.garment_id" class="layer-tag">
              <i class="dot" :style="{ background: colorChip(it.color) }"></i>{{ it.name }}
            </span>
          </div>
          <button type="button" class="btn btn-block load-board-btn" @click="loadToBoard(o)">
            <span>载入搭配板微调</span>
            <BaseIcon name="arrow-right" size="17px" />
          </button>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  padding: 16px 20px;
  margin-bottom: var(--space-6);
}

.controls .field {
  min-width: 150px;
}

.field-with-icon :deep(select) {
  width: 100%;
}

.controls-hint {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
}

.retry-btn {
  margin-left: auto;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 22px;
  transition: opacity 120ms ease-out, transform 120ms ease-out;
}

.grid.is-shuffling {
  opacity: 0.35;
  transform: translateY(-6px);
}

.look-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: card-in 360ms var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 60ms);
  transition: transform var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out);
}

.look-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
}

.preview {
  position: relative;
  padding: 12px;
  background: var(--surface-2);
  border-bottom: 1px solid var(--line);
}

.canvas-frame {
  overflow: hidden;
  border-radius: var(--radius-md);
}

.canvas-frame :deep(canvas) {
  display: block;
  width: 100%;
  height: auto;
}

.look-no {
  position: absolute;
  top: 22px;
  left: 22px;
  padding: 4px 11px;
  border-radius: var(--radius-pill);
  background: var(--ink);
  color: #fff8ee;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.16em;
  box-shadow: var(--shadow-sm);
}

.item-count {
  position: absolute;
  top: 22px;
  right: 22px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: rgba(255, 251, 244, 0.94);
  color: var(--brand-strong);
  font-size: 11px;
  font-weight: 600;
  box-shadow: var(--shadow-sm);
}

.info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 18px 18px;
  flex: 1;
}

.title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.title-row h3 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 18px;
}

.swatches {
  display: flex;
  gap: 4px;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid rgba(43, 33, 27, 0.14);
  flex: none;
}

.layers {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 10px;
  flex: 1;
}

.layer-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
}

.skeleton-card {
  padding: 12px;
}

.skeleton-preview {
  aspect-ratio: 3 / 4;
  margin-bottom: 14px;
}

.skeleton-line {
  height: 14px;
  margin-bottom: 8px;
}

.skeleton-line.short {
  width: 60%;
  margin-bottom: 0;
}

.loading-note {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}

@media (max-width: 700px) {
  .grid {
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px;
  }

  .controls-hint {
    margin-left: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .look-card,
  .grid {
    animation: none;
    transition: none;
  }
}
</style>