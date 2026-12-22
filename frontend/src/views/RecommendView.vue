<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { recommendApi } from '@/api/recommend'
import { SEASONS, OCCASIONS, colorChip } from '@/constants'
import { resolveImageUrl } from '@/utils/image'

const router = useRouter()
const season = ref(currentSeason())
const occasion = ref('all')
const outfits = ref([])
const loading = ref(false)
const error = ref('')
const generated = ref(false)

function currentSeason() {
  const m = new Date().getMonth() + 1
  if (m >= 3 && m <= 5) return 'spring'
  if (m >= 6 && m <= 8) return 'summer'
  if (m >= 9 && m <= 11) return 'autumn'
  return 'winter'
}

onMounted(generate)

async function generate() {
  loading.value = true
  error.value = ''
  try {
    const res = await recommendApi.generate({ season: season.value, occasion: occasion.value, count: 3 })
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
</script>

<template>
  <div>
    <div class="head">
      <div>
        <h1>今日推荐</h1>
        <p class="sub">根据你的衣柜和标签规则，生成可穿的搭配</p>
      </div>
    </div>

    <div class="controls">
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
      <button class="primary" :disabled="loading" @click="generate">{{ loading ? '生成中…' : '换一批' }}</button>
    </div>

    <p v-if="error" class="error">{{ error }}</p>

    <div v-if="loading" class="state">正在搭配…</div>
    <div v-else-if="generated && !outfits.length" class="state">
      <p>暂没有符合条件的搭配，先去衣柜补充衣物吧</p>
      <router-link to="/wardrobe" class="ghost btn-link">去衣柜</router-link>
    </div>
    <div v-else class="grid">
      <article v-for="(o, idx) in outfits" :key="idx" class="outfit-card">
        <div class="preview">
          <div
            v-for="(it, i) in o.items" :key="it.garment_id"
            class="chip" :style="{ backgroundImage: `url('${resolveImageUrl(it.image_url)}')`, left: `${i * 24}px`, zIndex: i + 1 }"
            :title="it.name"
          ></div>
        </div>
        <div class="info">
          <div class="title-row">
            <h3>{{ o.name }}</h3>
            <span class="count">{{ o.items.length }} 件</span>
          </div>
          <div class="layers">
            <span v-for="it in o.items" :key="it.garment_id" class="layer-tag">
              <i :style="{ background: colorChip(it.color) }"></i>{{ it.name }}
            </span>
          </div>
          <button class="primary wide" @click="loadToBoard(o)">载入搭配板微调 →</button>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.head { margin-bottom: 24px; }
h1 { font-size: 28px; margin: 0 0 6px; }
.sub { color: var(--muted); font-size: 14px; margin: 0; }
.controls { display: flex; gap: 12px; align-items: end; flex-wrap: wrap; margin-bottom: 28px; }
.controls label { font-size: 13px; font-weight: 600; }
.controls select {
  display: block; margin-top: 6px; padding: 10px 12px; min-width: 130px;
  border: 1px solid var(--line); border-radius: 9px; font-size: 14px; background: #fff;
}
button { border: 0; border-radius: 9px; padding: 10px 18px; font-size: 14px; font-weight: 600; }
.primary { background: var(--brand); color: #fff; }
.ghost { background: var(--brand-soft); color: var(--brand); }
.btn-link { display: inline-block; }
.primary:disabled { opacity: 0.6; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
.outfit-card { background: var(--surface); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
.preview { position: relative; height: 180px; background: var(--brand-soft); }
.chip {
  position: absolute; top: 24px; width: 92px; height: 126px; border-radius: 10px;
  border: 2px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.12); background: var(--brand-soft, #f3e7df) center/contain no-repeat;
}
.info { padding: 16px; }
.title-row { display: flex; justify-content: space-between; align-items: center; }
.title-row h3 { margin: 0 0 10px; font-size: 16px; }
.count { font-size: 12px; color: var(--muted); }
.layers { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.layer-tag { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted); }
.layer-tag i { width: 8px; height: 8px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.1); }
.wide { width: 100%; }
.state { text-align: center; padding: 60px 20px; color: var(--muted); }
.error { color: #c0392b; }
</style>
