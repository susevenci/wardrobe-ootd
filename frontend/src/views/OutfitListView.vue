<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { outfitsApi } from '@/api/outfits'
import { SEASONS, OCCASIONS, colorChip } from '@/constants'
import { resolveImageUrl } from '@/utils/image'

const router = useRouter()
const outfits = ref([])
const error = ref('')
const loading = ref(true)

async function load() {
  loading.value = true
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
</script>

<template>
  <div>
    <div class="head">
      <div>
        <h1>我的搭配</h1>
        <p class="sub">你保存的所有 look</p>
      </div>
      <router-link to="/outfit" class="primary btn-link">+ 新建搭配</router-link>
    </div>

    <p v-if="error" class="error">{{ error }}</p>
    <div v-if="loading" class="state">加载中…</div>
    <div v-else-if="!outfits.length" class="state">
      <p>还没有保存过搭配</p>
      <router-link to="/outfit" class="ghost btn-link">去搭配</router-link>
    </div>
    <div v-else class="grid">
      <article v-for="o in outfits" :key="o.id" class="outfit-card">
        <div class="preview">
          <div
            v-for="(it, idx) in o.items.slice(0, 6)" :key="it.id"
            class="chip" :style="{ backgroundImage: `url('${resolveImageUrl(it.image_url)}')`, zIndex: idx + 1, left: `${idx * 26}px` }"
            :title="it.name"
          ></div>
          <span v-if="!o.items.length" class="no-items">空搭配</span>
        </div>
        <div class="info">
          <h3>{{ o.name }}</h3>
          <div class="tags">
            <span>{{ seasonLabel(o.season) }}</span>
            <span>{{ occasionLabel(o.occasion) }}</span>
            <span>{{ o.items.length }} 件</span>
          </div>
          <div class="layers">
            <span v-for="it in o.items" :key="it.id" class="layer-tag">
              <i :style="{ background: colorChip(it.color) }"></i>{{ it.name }}
            </span>
          </div>
          <div class="actions">
            <button class="ghost" @click="edit(o)">编辑</button>
            <button class="danger" @click="remove(o)">删除</button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
h1 { font-size: 28px; margin: 0 0 6px; }
.sub { color: var(--muted); font-size: 14px; margin: 0; }
.btn-link { display: inline-block; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }
.outfit-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.preview { position: relative; height: 170px; background: var(--brand-soft); padding-left: 16px; }
.chip {
  position: absolute; top: 20px; width: 88px; height: 120px; border-radius: 10px;
  border: 2px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.1); background: #eee center/cover no-repeat;
}
.no-items { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.info { padding: 16px; }
.info h3 { margin: 0 0 8px; font-size: 16px; }
.tags { display: flex; gap: 6px; margin-bottom: 10px; }
.tags span { font-size: 11px; color: var(--muted); background: var(--bg); padding: 3px 8px; border-radius: 6px; }
.layers { display: flex; flex-wrap: wrap; gap: 5px; min-height: 24px; }
.layer-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted); }
.layer-tag i { width: 8px; height: 8px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.1); }
.actions { display: flex; gap: 8px; margin-top: 14px; }
button { border: 0; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; }
.ghost { background: var(--brand-soft); color: var(--brand); }
.danger { background: #fbeae7; color: #c0392b; }
.primary { background: var(--brand); color: #fff; }
.state { text-align: center; padding: 60px 20px; color: var(--muted); }
.error { color: #c0392b; }
</style>
