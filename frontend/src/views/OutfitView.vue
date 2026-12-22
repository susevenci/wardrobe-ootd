<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { garmentsApi } from '@/api/garments'
import { outfitsApi } from '@/api/outfits'
import GarmentCard from '@/components/GarmentCard.vue'
import OutfitBoard from '@/components/OutfitBoard.vue'
import {
  emptyBoard, removeFromSlot, moveInSlot, serialize, deserialize, countItems,
  setItemLayout, clearItemLayout, clearAllLayouts, toggleGarmentInSlot,
} from '@/utils/outfit-board'
import { SEASONS, OCCASIONS } from '@/constants'

const route = useRoute()
const router = useRouter()

const wardrobe = ref([])
const board = ref(emptyBoard())
const name = ref('我的搭配')
const season = ref('all')
const occasion = ref('all')
const error = ref('')
const saving = ref(false)
const editingId = ref(null)

const itemCount = computed(() => countItems(board.value))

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
    <div class="head">
      <div>
        <h1>{{ editingId ? '编辑搭配' : '搭配板' }}</h1>
        <p class="sub">点击左侧衣物加入/移出；画布可拖动、缩放、翻转，点选后可删除</p>
      </div>
      <router-link to="/outfits" class="ghost btn-link">我的搭配</router-link>
    </div>

    <div class="layout">
      <section class="picker">
        <h2>我的衣柜 <span>{{ wardrobe.length }}</span></h2>
        <div class="picker-grid">
          <GarmentCard
            v-for="g in wardrobe" :key="g.id" :garment="g"
            selectable :selected="isSelected(g)" @toggle="toggleGarment"
          />
        </div>
      </section>

      <section class="builder">
        <div class="meta">
          <label>搭配名称
            <input v-model="name" type="text" placeholder="如：冬日通勤">
          </label>
          <div class="row">
            <label>季节
              <select v-model="season">
                <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
              </select>
            </label>
            <label>场合
              <select v-model="occasion">
                <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </label>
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

        <p v-if="error" class="error">{{ error }}</p>
        <div class="actions">
          <span class="count">共 {{ itemCount }} 件</span>
          <button class="ghost" @click="clearBoard">清空</button>
          <button class="primary" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存搭配' }}</button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; gap: 12px; }
h1 { font-size: 28px; margin: 0 0 6px; }
.sub { color: var(--muted); font-size: 13px; margin: 0; }
.btn-link { display: inline-block; }
.layout { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
.picker, .builder { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 18px; min-width: 0; }
.picker h2 { font-size: 16px; margin: 0 0 14px; }
.picker h2 span { color: var(--muted); font-weight: 400; font-size: 13px; }
.picker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 10px; max-height: 560px; overflow: auto; }
.meta label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 12px; }
.meta input, .meta select {
  display: block; width: 100%; margin-top: 6px; padding: 10px 12px;
  border: 1px solid var(--line); border-radius: 9px; font-size: 14px; background: #fff;
}
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.error { color: #c0392b; font-size: 13px; }
.actions { display: flex; align-items: center; gap: 10px; margin-top: 18px; }
.count { margin-right: auto; color: var(--muted); font-size: 13px; }
button { border: 0; border-radius: 9px; padding: 10px 18px; font-size: 14px; font-weight: 600; }
.primary { background: var(--brand); color: #fff; }
.ghost { background: var(--brand-soft); color: var(--brand); }
.primary:disabled { opacity: 0.6; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
</style>
