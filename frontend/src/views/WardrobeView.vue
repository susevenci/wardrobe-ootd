<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import { garmentsApi } from '@/api/garments'
import GarmentCard from '@/components/GarmentCard.vue'
import GarmentForm from '@/components/GarmentForm.vue'
import GarmentBatchForm from '@/components/GarmentBatchForm.vue'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import { SLOTS, SEASONS, OCCASIONS, COLOR_LABELS, colorChip } from '@/constants'

const garments = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = 12
const loading = ref(false)
const error = ref('')

const filters = reactive({ slot: '', season: '', occasion: '', keyword: '' })
const showForm = ref(false)
const editing = ref(null)
const showBatch = ref(false)

const SLOT_ICONS = {
  top: 't-shirt',
  bottom: 'trousers',
  shoes: 'shoes',
  accessory: 'handbag',
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const paletteColors = computed(() => {
  const seen = new Set()
  return garments.value
    .map((g) => g.color)
    .filter((c) => c && !seen.has(c) && seen.add(c))
    .slice(0, 8)
})
const slotSummary = computed(() => {
  const seen = new Set()
  return garments.value
    .map((g) => g.slot)
    .filter((s) => s && !seen.has(s) && seen.add(s))
    .map((value) => ({
      value,
      label: SLOTS.find((s) => s.value === value)?.label || value,
      icon: SLOT_ICONS[value] || 'hanger',
    }))
})
const hasFilter = computed(() =>
  Object.values(filters).some((v) => Boolean(v)),
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await garmentsApi.list({
      page: page.value,
      pageSize,
      ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
    })
    garments.value = res.data.list
    total.value = res.data.total
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

watch(
  () => [filters.slot, filters.season, filters.occasion, filters.keyword],
  () => { page.value = 1; load() },
)

function resetFilters() {
  filters.slot = ''
  filters.season = ''
  filters.occasion = ''
  filters.keyword = ''
}

function openCreate() {
  editing.value = null
  showForm.value = true
}
function openEdit(g) {
  editing.value = g
  showForm.value = true
}
function closeForm() {
  showForm.value = false
  editing.value = null
}
function onSaved() {
  closeForm()
  load()
}

function openBatch() {
  showForm.value = false
  editing.value = null
  showBatch.value = true
}
function closeBatch() {
  showBatch.value = false
}
function onBatchSaved() {
  closeBatch()
  page.value = 1
  load()
}

async function remove(g) {
  if (!confirm(`确定删除「${g.name}」吗？`)) return
  try {
    await garmentsApi.remove(g.id)
    if (garments.value.length === 1 && page.value > 1) page.value--
    load()
  } catch (e) {
    error.value = e.message
  }
}

function changePage(delta) {
  const next = page.value + delta
  if (next < 1 || next > Math.ceil(total.value / pageSize)) return
  page.value = next
  load()
}

function onKeydown(e) {
  if (e.key !== 'Escape') return
  if (showForm.value) closeForm()
  else if (showBatch.value) closeBatch()
}

onMounted(() => {
  load()
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div>
    <PageHeader
      eyebrow="MY WARDROBE"
      title="我的衣柜"
      :subtitle="`共 ${total} 件衣物 · 第 ${page} / ${pageCount} 页`"
    >
      <button type="button" class="btn" @click="openCreate">
        <BaseIcon name="plus" size="18px" />
        <span>添加衣服</span>
      </button>
      <button type="button" class="btn btn-ghost" @click="openBatch">
        <BaseIcon name="upload" size="18px" />
        <span>批量添加</span>
      </button>
    </PageHeader>

    <!-- 概览条 -->
    <div v-if="total > 0 && !loading" class="overview card-surface">
      <div class="overview-count">
        <span class="overview-num tabular">{{ total }}</span>
        <span class="overview-label">件衣物</span>
        <span class="overview-page">第 {{ page }} / {{ pageCount }} 页</span>
      </div>
      <div class="overview-groups">
        <div v-if="paletteColors.length" class="overview-group">
          <span class="overview-group-title">本页色板</span>
          <span
            v-for="c in paletteColors"
            :key="c"
            class="palette-item"
            :title="COLOR_LABELS[c] || c"
          >
            <i class="dot" :style="{ background: colorChip(c) }" />
            <span>{{ COLOR_LABELS[c] || c }}</span>
          </span>
        </div>
        <div v-if="slotSummary.length" class="overview-group">
          <span class="overview-group-title">本页部位</span>
          <span v-for="s in slotSummary" :key="s.value" class="tag is-brand">
            <BaseIcon :name="s.icon" size="13px" />
            {{ s.label }}
          </span>
        </div>
      </div>
    </div>

    <!-- 筛选卡 -->
    <section class="filter-card card-surface" aria-label="筛选衣物">
      <div class="filter-row">
        <div class="filter-search field-with-icon">
          <BaseIcon name="search" size="18px" />
          <input v-model="filters.keyword" type="search" placeholder="搜索名称…" aria-label="搜索衣物名称" />
          <button
            v-if="filters.keyword"
            type="button"
            class="search-clear"
            aria-label="清空搜索"
            @click="filters.keyword = ''"
          >
            <BaseIcon name="close" size="14px" />
          </button>
        </div>

        <div class="filter-select field-with-icon">
          <BaseIcon name="date" size="17px" />
          <select v-model="filters.season" aria-label="按季节筛选">
            <option value="">全部季节</option>
            <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>

        <div class="filter-select field-with-icon">
          <BaseIcon name="star" size="17px" />
          <select v-model="filters.occasion" aria-label="按场合筛选">
            <option value="">全部场合</option>
            <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </div>

        <button
          v-if="hasFilter"
          type="button"
          class="btn btn-ghost btn-sm"
          @click="resetFilters"
        >
          <BaseIcon name="refresh" size="15px" />
          <span>重置筛选</span>
        </button>
      </div>

      <div class="filter-row chip-row">
        <button
          type="button"
          class="chip"
          :class="{ 'is-active': !filters.slot }"
          @click="filters.slot = ''"
        >
          <BaseIcon name="filter" size="14px" />
          <span>全部部位</span>
        </button>
        <button
          v-for="s in SLOTS"
          :key="s.value"
          type="button"
          class="chip"
          :class="{ 'is-active': filters.slot === s.value }"
          @click="filters.slot = s.value"
        >
          <BaseIcon :name="SLOT_ICONS[s.value] || 'hanger'" size="14px" />
          <span>{{ s.label }}</span>
        </button>
      </div>
    </section>

    <p v-if="error" class="notice is-error">
      <BaseIcon name="warning" size="17px" />
      <span>{{ error }}</span>
      <button type="button" class="btn-link retry-btn" @click="load">
        <BaseIcon name="refresh" size="15px" />
        <span>重试</span>
      </button>
    </p>

    <!-- 加载骨架 -->
    <div v-if="loading" class="grid" aria-busy="true" aria-label="加载中">
      <div v-for="i in 6" :key="i" class="skeleton-card card-surface">
        <div class="skeleton skeleton-thumb" />
        <div class="skeleton skeleton-line" />
        <div class="skeleton skeleton-line short" />
      </div>
    </div>

    <!-- 空状态 -->
    <EmptyState
      v-else-if="!garments.length"
      lottie="hanger"
      :title="hasFilter ? '没有符合条件的衣物' : '衣柜还是空的'"
      :description="hasFilter ? '试试放宽筛选条件，或重置筛选看看全部衣物。' : '把喜欢的衣服拍照入库，从第一件开始整理你的数字衣帽间。'"
    >
      <button type="button" class="btn" @click="openCreate">
        <BaseIcon name="upload" size="17px" />
        <span>上传第一件衣服</span>
      </button>
      <button type="button" class="btn btn-ghost" @click="openBatch">
        <BaseIcon name="plus" size="17px" />
        <span>批量添加</span>
      </button>
    </EmptyState>

    <!-- 衣物网格 -->
    <div v-else class="grid">
      <GarmentCard
        v-for="(g, i) in garments"
        :key="g.id"
        :garment="g"
        :style="{ '--i': i % 12 }"
        class="anim-card-in"
        @edit="openEdit"
        @remove="remove"
      />
    </div>

    <div v-if="total > pageSize" class="pager">
      <button type="button" class="btn btn-ghost btn-sm" :disabled="page <= 1" @click="changePage(-1)">
        <BaseIcon name="arrow-left" size="16px" />
        <span>上一页</span>
      </button>
      <span class="pager-info tabular">{{ page }} / {{ pageCount }}</span>
      <button
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="page >= pageCount"
        @click="changePage(1)"
      >
        <span>下一页</span>
        <BaseIcon name="arrow-right" size="16px" />
      </button>
    </div>

    <!-- 添加 / 编辑弹窗 -->
    <div v-if="showForm" class="modal" @click.self="closeForm">
      <div class="modal-card" role="dialog" aria-modal="true" :aria-label="editing ? '编辑衣服' : '添加衣服'">
        <header class="modal-head">
          <div>
            <span class="modal-eyebrow">{{ editing ? 'EDIT PIECE' : 'NEW PIECE' }}</span>
            <h2>{{ editing ? '编辑衣服' : '添加衣服' }}</h2>
          </div>
          <button type="button" class="btn-icon" aria-label="关闭" @click="closeForm">
            <BaseIcon name="close" size="18px" />
          </button>
        </header>
        <GarmentForm :garment="editing" @saved="onSaved" @cancel="closeForm" />
      </div>
    </div>

    <!-- 批量添加弹窗 -->
    <div v-if="showBatch" class="modal" @click.self="closeBatch">
      <div class="modal-card wide" role="dialog" aria-modal="true" aria-label="批量添加衣服">
        <header class="modal-head">
          <div>
            <span class="modal-eyebrow">BATCH IMPORT</span>
            <h2>批量添加衣服</h2>
          </div>
          <button type="button" class="btn-icon" aria-label="关闭" @click="closeBatch">
            <BaseIcon name="close" size="18px" />
          </button>
        </header>
        <GarmentBatchForm @saved="onBatchSaved" @cancel="closeBatch" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.overview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  flex-wrap: wrap;
  padding: 16px 22px;
  margin-bottom: var(--space-4);
}

.overview-count {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.overview-num {
  font-family: var(--font-latin);
  font-size: 32px;
  color: var(--brand);
  line-height: 1;
}

.overview-label {
  font-family: var(--font-serif);
  font-size: 16px;
}

.overview-page {
  margin-left: 6px;
  font-size: 12px;
  color: var(--muted);
}

.overview-groups {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  flex-wrap: wrap;
}

.overview-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.overview-group-title {
  font-size: 12px;
  color: var(--muted);
}

.palette-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--ink-soft);
}

.filter-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px;
  margin-bottom: var(--space-5);
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-search {
  flex: 1;
  min-width: 200px;
}

.filter-search input,
.filter-select select {
  width: 100%;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  font-size: 14px;
  transition:
    border-color var(--dur-base),
    box-shadow var(--dur-base);
}

.filter-search input:focus,
.filter-select select:focus {
  outline: none;
  border-color: var(--brand);
  box-shadow: var(--focus-ring);
}

.filter-select {
  min-width: 140px;
}

.search-clear {
  position: absolute;
  right: 8px;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--muted);
}

.search-clear:hover {
  color: var(--brand);
}

.retry-btn {
  margin-left: auto;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 18px;
}

.skeleton-card {
  padding: 10px;
}

.skeleton-thumb {
  aspect-ratio: 3 / 4;
  margin-bottom: 12px;
}

.skeleton-line {
  height: 14px;
  margin-bottom: 8px;
}

.skeleton-line.short {
  width: 60%;
  margin-bottom: 0;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  margin-top: var(--space-6);
}

.pager-info {
  font-size: 13px;
  color: var(--muted);
}

.modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(43, 33, 27, 0.46);
  backdrop-filter: blur(6px);
  animation: backdrop-in 180ms ease-out;
}

.modal-card {
  width: 100%;
  max-width: 640px;
  max-height: 92vh;
  overflow: auto;
  padding: 26px 28px 30px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  animation: modal-in 280ms var(--ease-spring);
}

.modal-card.wide {
  max-width: 980px;
}

.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px dashed var(--line-strong);
}

.modal-eyebrow {
  display: inline-block;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.modal-head h2 {
  margin-top: 4px;
  font-family: var(--font-serif);
  font-size: 22px;
}

@media (max-width: 700px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .modal {
    padding: 10px;
  }

  .modal-card {
    padding: 20px 16px 24px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .anim-card-in,
  .modal,
  .modal-card {
    animation: none;
  }
}
</style>