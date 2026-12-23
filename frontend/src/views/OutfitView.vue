<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { garmentsApi } from '@/api/garments'
import { outfitsApi } from '@/api/outfits'
import GarmentCard from '@/components/GarmentCard.vue'
import OutfitBoard from '@/components/OutfitBoard.vue'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import { useToast } from '@/composables/useToast'
import {
  emptyBoard, removeFromSlot, moveInSlot, serialize, deserialize, countItems,
  setItemLayout, clearItemLayout, clearAllLayouts, toggleGarmentInSlot,
} from '@/utils/outfit-board'
import { SLOTS, SEASONS, OCCASIONS } from '@/constants'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const wardrobe = ref([])
const board = ref(emptyBoard())
const name = ref('我的搭配')
const season = ref('all')
const occasion = ref('all')
const error = ref('')
const saving = ref(false)
const editingId = ref(null)

const pickerKeyword = ref('')
const pickerSlot = ref('')

const SLOT_ICONS = {
  top: 't-shirt',
  bottom: 'trousers',
  shoes: 'shoes',
  accessory: 'handbag',
}

const itemCount = computed(() => countItems(board.value))
const filteredWardrobe = computed(() => {
  const kw = pickerKeyword.value.trim().toLowerCase()
  return wardrobe.value.filter((g) => {
    if (pickerSlot.value && g.slot !== pickerSlot.value) return false
    if (kw && !(g.name || '').toLowerCase().includes(kw)) return false
    return true
  })
})

onMounted(async () => {
  try {
    const res = await garmentsApi.list({ page: 1, pageSize: 50 })
    wardrobe.value = res.data.list
    if (route.query.load) {
      const loaded = await outfitsApi.get(route.query.load)
      applyOutfit(loaded.data)
    } else if (route.query.fromRecommend) {
      const raw = sessionStorage.getItem('wardrobe_pending_outfit')
      if (raw) {
        const outfit = JSON.parse(raw)
        board.value = deserialize(outfit.items)
        sessionStorage.removeItem('wardrobe_pending_outfit')
      }
    }
  } catch (e) {
    error.value = e.message
  }
})

function applyOutfit(outfit) {
  editingId.value = outfit.id
  name.value = outfit.name
  season.value = outfit.season || 'all'
  occasion.value = outfit.occasion || 'all'
  board.value = deserialize(outfit.items)
}

function toggleGarment(g) {
  board.value = toggleGarmentInSlot(board.value, g)
}

function isSelected(g) {
  return Boolean(board.value[g.slot]?.some((it) => it.id === g.id))
}

function removeItem(slot, garmentId) {
  board.value = removeFromSlot(board.value, slot, garmentId)
}

function moveItem(slot, from, to) {
  board.value = moveInSlot(board.value, slot, from, to)
}

function updateItemLayout(slot, garmentId, layout) {
  board.value = setItemLayout(board.value, slot, garmentId, layout)
}

function resetItemLayout(slot, garmentId) {
  board.value = clearItemLayout(board.value, slot, garmentId)
}

function resetAllLayouts() {
  board.value = clearAllLayouts(board.value)
}

function clearBoard() {
  board.value = emptyBoard()
  editingId.value = null
  name.value = '我的搭配'
}

async function save() {
  if (itemCount.value === 0) {
    error.value = '请先添加至少一件衣物'
    return
  }
  error.value = ''
  saving.value = true
  try {
    const payload = {
      name: name.value,
      season: season.value,
      occasion: occasion.value,
      items: serialize(board.value),
    }
    if (editingId.value) {
      await outfitsApi.update(editingId.value, payload)
    } else {
      await outfitsApi.create(payload)
    }
    toast.success('搭配已保存', { lottie: 'success' })
    router.push({ name: 'outfits' })
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader
      eyebrow="STYLE LAB"
      :title="editingId ? '编辑搭配' : '搭配板'"
      subtitle="点击左侧衣物加入/移出；画布可拖动、缩放、翻转，点选后可删除"
    >
      <router-link to="/outfits" class="btn btn-ghost">
        <BaseIcon name="bookmark" size="17px" />
        <span>我的搭配</span>
      </router-link>
    </PageHeader>

    <div class="layout">
      <section class="picker card-surface" aria-label="衣柜选衣区">
        <div class="picker-head">
          <h2>我的衣柜 <span class="tag">{{ wardrobe.length }}</span></h2>
          <div class="field-with-icon picker-search">
            <BaseIcon name="search" size="17px" />
            <input
              v-model="pickerKeyword"
              type="search"
              placeholder="按名称搜索…"
              aria-label="搜索衣柜衣物"
            />
          </div>
          <div class="chip-row">
            <button
              type="button"
              class="chip"
              :class="{ 'is-active': !pickerSlot }"
              @click="pickerSlot = ''"
            >
              <BaseIcon name="filter" size="14px" />
              <span>全部</span>
            </button>
            <button
              v-for="s in SLOTS"
              :key="s.value"
              type="button"
              class="chip"
              :class="{ 'is-active': pickerSlot === s.value }"
              @click="pickerSlot = s.value"
            >
              <BaseIcon :name="SLOT_ICONS[s.value] || 'hanger'" size="14px" />
              <span>{{ s.label }}</span>
            </button>
          </div>
        </div>

        <div class="picker-grid">
          <GarmentCard
            v-for="g in filteredWardrobe"
            :key="g.id"
            :garment="g"
            selectable
            :selected="isSelected(g)"
            @toggle="toggleGarment"
          />
        </div>
        <EmptyState
          v-if="!filteredWardrobe.length"
          icon="search"
          title="没有匹配的衣物"
          description="换个关键词或部位看看，或先去衣柜添加衣物。"
        />
      </section>

      <section class="builder">
        <div class="meta card-surface">
          <div class="field">
            <label class="field-label" for="outfit-name">搭配名称</label>
            <input
              id="outfit-name"
              v-model="name"
              class="name-input"
              type="text"
              placeholder="如：冬日通勤"
            />
          </div>
          <div class="row">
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
          </div>
        </div>

        <OutfitBoard
          :board="board"
          :name="name"
          @move="moveItem"
          @remove="removeItem"
          @update-layout="updateItemLayout"
          @reset-layout="resetItemLayout"
          @reset-all-layout="resetAllLayouts"
        />

        <p v-if="error" class="notice is-error">
          <BaseIcon name="warning" size="16px" />
          <span>{{ error }}</span>
        </p>

        <div class="actions card-surface">
          <span class="count">
            <BaseIcon name="layers" size="17px" />
            <span>共 {{ itemCount }} 件</span>
          </span>
          <div class="action-btns">
            <button type="button" class="btn btn-ghost" @click="clearBoard">
              <BaseIcon name="trash" size="17px" />
              <span>清空</span>
            </button>
            <button type="button" class="btn" :disabled="saving" @click="save">
              <BaseIcon :name="saving ? 'refresh' : 'save'" size="17px" :class="{ spin: saving }" />
              <span>{{ saving ? '保存中…' : '保存搭配' }}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
  gap: 24px;
  align-items: start;
}

.picker {
  position: sticky;
  top: calc(var(--header-h) + 20px);
  max-height: calc(100vh - 110px);
  display: flex;
  flex-direction: column;
  padding: 18px;
  min-width: 0;
}

.picker-head {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px dashed var(--line-strong);
}

.picker-head h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-family: var(--font-serif);
  font-size: 18px;
}

.picker-search input {
  width: 100%;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  font-size: 13px;
}

.picker-search input:focus {
  outline: none;
  border-color: var(--brand);
  box-shadow: var(--focus-ring);
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 12px;
  overflow-y: auto;
  padding-right: 2px;
}

.builder {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px;
}

.name-input {
  font-family: var(--font-serif);
  font-size: 18px;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field-with-icon :deep(select) {
  width: 100%;
}

.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 18px;
}

.count {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--muted);
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 10px;
}

@media (max-width: 960px) {
  .layout {
    grid-template-columns: 1fr;
  }

  .picker {
    position: static;
    max-height: none;
  }

  .picker-grid {
    max-height: 380px;
  }
}
</style>