<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { outfitsApi } from '@/api/outfits'
import { SEASONS, OCCASIONS, colorChip } from '@/constants'
import OutfitLookCanvas from '@/components/OutfitLookCanvas.vue'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import { boardFromItems } from '@/utils/outfit-compose'

const router = useRouter()
const outfits = ref([])
const error = ref('')
const loading = ref(true)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await outfitsApi.list({ page: 1, pageSize: 50 })
    outfits.value = res.data.list
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

onMounted(load)

function edit(outfit) {
  router.push({ name: 'outfit', query: { load: outfit.id } })
}

async function remove(outfit) {
  if (!confirm(`确定删除搭配「${outfit.name}」吗？`)) return
  try {
    await outfitsApi.remove(outfit.id)
    load()
  } catch (e) {
    error.value = e.message
  }
}

const seasonLabel = (v) => SEASONS.find((s) => s.value === v)?.label || v
const occasionLabel = (v) => OCCASIONS.find((o) => o.value === v)?.label || v
const lookNo = (i) => `LOOK ${String(i + 1).padStart(2, '0')}`
</script>

<template>
  <div>
    <PageHeader
      eyebrow="LOOKBOOK"
      title="我的搭配"
      subtitle="你保存的所有 look"
    >
      <router-link to="/outfit" class="btn">
        <BaseIcon name="plus" size="18px" />
        <span>新建搭配</span>
      </router-link>
    </PageHeader>

    <p v-if="error" class="notice is-error">
      <BaseIcon name="warning" size="16px" />
      <span>{{ error }}</span>
      <button type="button" class="btn-link retry-btn" @click="load">
        <BaseIcon name="refresh" size="15px" />
        <span>重试</span>
      </button>
    </p>

    <div v-if="loading" class="grid" aria-busy="true" aria-label="加载中">
      <div v-for="i in 6" :key="i" class="skeleton-card card-surface">
        <div class="skeleton skeleton-preview" />
        <div class="skeleton skeleton-line" />
        <div class="skeleton skeleton-line short" />
      </div>
    </div>

    <EmptyState
      v-else-if="!outfits.length"
      lottie="hanger"
      title="还没有保存过搭配"
      description="去搭配板点选衣物，拼出你的第一套 look 吧。"
    >
      <router-link to="/outfit" class="btn">
        <BaseIcon name="plus" size="17px" />
        <span>去搭配</span>
      </router-link>
    </EmptyState>

    <div v-else class="grid">
      <article
        v-for="(o, idx) in outfits"
        :key="o.id"
        class="outfit-card card-surface"
        :style="{ '--i': idx % 12 }"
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
          <span v-if="!o.items.length" class="no-items">空搭配</span>
        </div>
        <div class="info">
          <h3>{{ o.name }}</h3>
          <div class="tags">
            <span class="tag is-olive"><BaseIcon name="date" size="12px" />{{ seasonLabel(o.season) }}</span>
            <span class="tag"><BaseIcon name="star" size="12px" />{{ occasionLabel(o.occasion) }}</span>
            <span class="tag is-brand"><BaseIcon name="layers" size="12px" />{{ o.items.length }} 件</span>
          </div>
          <div class="layers">
            <span v-for="it in o.items" :key="it.id" class="layer-tag">
              <i class="dot" :style="{ background: colorChip(it.color) }"></i>{{ it.name }}
            </span>
          </div>
          <div class="actions">
            <button type="button" class="btn btn-soft btn-sm" @click="edit(o)">
              <BaseIcon name="edit" size="15px" />
              <span>编辑</span>
            </button>
            <button type="button" class="btn btn-ghost btn-danger btn-sm" @click="remove(o)">
              <BaseIcon name="trash" size="15px" />
              <span>删除</span>
            </button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 22px;
}

.outfit-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: transform var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out);
}

.outfit-card:hover {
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
  transition: transform var(--dur-base) var(--ease-out);
}

.outfit-card:hover .canvas-frame :deep(canvas) {
  transform: scale(1.02);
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

.no-items {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 13px;
}

.info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 18px 18px;
  flex: 1;
}

.info h3 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 20px;
}

.tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.layers {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 10px;
  min-height: 24px;
  flex: 1;
}

.layer-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1px solid rgba(43, 33, 27, 0.14);
  flex: none;
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.retry-btn {
  margin-left: auto;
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

@media (max-width: 700px) {
  .grid {
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .outfit-card,
  .canvas-frame :deep(canvas) {
    transition: none;
  }
}
</style>