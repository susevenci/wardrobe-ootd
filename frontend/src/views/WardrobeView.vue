<script setup>
import { ref, reactive, watch, onMounted } from 'vue'
import { garmentsApi } from '@/api/garments'
import GarmentCard from '@/components/GarmentCard.vue'
import GarmentForm from '@/components/GarmentForm.vue'
import GarmentBatchForm from '@/components/GarmentBatchForm.vue'
import { SLOTS, SEASONS, OCCASIONS } from '@/constants'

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

onMounted(load)

watch(
  () => [filters.slot, filters.season, filters.occasion, filters.keyword],
  () => { page.value = 1; load() },
)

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
</script>

<template>
  <div>
    <div class="head">
      <div>
        <h1>我的衣柜</h1>
        <p class="sub">共 {{ total }} 件衣物 · 第 {{ page }} / {{ Math.max(1, Math.ceil(total / pageSize)) }} 页</p>
      </div>
      <div class="head-actions">
        <button class="primary" @click="openCreate">+ 添加衣服</button>
        <button class="ghost" @click="openBatch">批量添加</button>
      </div>
    </div>

    <div class="filters">
      <input v-model="filters.keyword" class="search" type="search" placeholder="搜索名称…">
      <select v-model="filters.slot">
        <option value="">全部部位</option>
        <option v-for="s in SLOTS" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
      <select v-model="filters.season">
        <option value="">全部季节</option>
        <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
      <select v-model="filters.occasion">
        <option value="">全部场合</option>
        <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
    </div>

    <p v-if="error" class="error">{{ error }}</p>

    <div v-if="loading" class="state">加载中…</div>
    <div v-else-if="!garments.length" class="state empty">
      <p>衣柜还是空的</p>
      <div class="empty-actions">
        <button class="ghost" @click="openCreate">上传第一件衣服</button>
        <button class="ghost" @click="openBatch">批量添加</button>
      </div>
    </div>
    <div v-else class="grid">
      <GarmentCard v-for="g in garments" :key="g.id" :garment="g" @edit="openEdit" @remove="remove" />
    </div>

    <div v-if="total > pageSize" class="pager">
      <button :disabled="page <= 1" @click="changePage(-1)">上一页</button>
      <span>{{ page }} / {{ Math.ceil(total / pageSize) }}</span>
      <button :disabled="page >= Math.ceil(total / pageSize)" @click="changePage(1)">下一页</button>
    </div>

    <div v-if="showForm" class="modal" @click.self="closeForm">
      <div class="modal-card">
        <h2>{{ editing ? '编辑衣服' : '添加衣服' }}</h2>
        <GarmentForm :garment="editing" @saved="onSaved" @cancel="closeForm" />
      </div>
    </div>

    <div v-if="showBatch" class="modal" @click.self="closeBatch">
      <div class="modal-card wide">
        <h2>批量添加衣服</h2>
        <GarmentBatchForm @saved="onBatchSaved" @cancel="closeBatch" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
.head-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.empty-actions { display: flex; gap: 10px; justify-content: center; }
h1 { font-size: 28px; margin: 0 0 6px; }
.sub { color: var(--muted); font-size: 14px; margin: 0; }
button { border: 0; border-radius: 10px; padding: 11px 20px; font-size: 14px; font-weight: 600; }
.primary { background: var(--brand); color: #fff; }
.ghost { background: var(--brand-soft); color: var(--brand); }
.filters { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 24px; }
.filters input, .filters select {
  padding: 10px 12px; border: 1px solid var(--line); border-radius: 9px;
  font-size: 14px; background: #fff;
}
.filters .search { flex: 1; min-width: 180px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 18px; }
.state { text-align: center; padding: 60px 20px; color: var(--muted); }
.state.empty p { font-size: 16px; }
.error { color: #c0392b; font-size: 14px; }
.pager { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 28px; }
.pager button { background: var(--surface); border: 1px solid var(--line); color: var(--ink); }
.pager button:disabled { opacity: 0.4; }
.modal { position: fixed; inset: 0; background: rgba(30, 25, 20, 0.45); display: grid; place-items: center; z-index: 50; padding: 20px; }
.modal-card { background: var(--surface); border-radius: 18px; padding: 28px; width: 100%; max-width: 640px; max-height: 90vh; overflow: auto; }
.modal-card.wide { max-width: 900px; }
.modal-card h2 { margin: 0 0 20px; font-size: 20px; }
</style>
