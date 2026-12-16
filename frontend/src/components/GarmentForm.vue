<script setup>
import { ref, watch } from 'vue'
import { garmentsApi } from '@/api/garments'
import { SLOTS, SEASONS, OCCASIONS, LAYERS, COLORS, COLOR_LABELS } from '@/constants'
import { resolveImageUrl } from '@/utils/image'

const props = defineProps({
  garment: { type: Object, default: null },
})
const emit = defineEmits(['saved', 'cancel'])

const empty = () => ({
  name: '', slot: 'top', color: 'white', season: 'all', occasion: 'all', layer: 'na',
})

const form = ref(empty())
const image = ref(null)
const preview = ref('')
const error = ref('')
const loading = ref(false)

watch(
  () => props.garment,
  (g) => {
    form.value = g
      ? { name: g.name, slot: g.slot, color: g.color, season: g.season, occasion: g.occasion, layer: g.layer }
      : empty()
    preview.value = resolveImageUrl(g?.image_url)
    image.value = null
  },
  { immediate: true },
)

function onImageChange(e) {
  const file = e.target.files[0]
  if (!file) return
  image.value = file
  preview.value = URL.createObjectURL(file)
}

async function submit() {
  error.value = ''
  if (!props.garment && !image.value) {
    error.value = '请选择一张图片'
    return
  }
  loading.value = true
  try {
    const fd = new FormData()
    fd.append('name', form.value.name)
    fd.append('slot', form.value.slot)
    fd.append('color', form.value.color)
    fd.append('season', form.value.season)
    fd.append('occasion', form.value.occasion)
    fd.append('layer', form.value.layer)
    if (image.value) fd.append('image', image.value)
    if (props.garment) {
      await garmentsApi.update(props.garment.id, fd)
    } else {
      await garmentsApi.create(fd)
    }
    emit('saved')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="form" @submit.prevent="submit">
    <div class="upload">
      <label class="preview" :style="preview ? { backgroundImage: `url(${preview})` } : {}">
        <span v-if="!preview">+ 上传图片</span>
        <input type="file" accept="image/*" @change="onImageChange" hidden>
      </label>
      <p class="tip">点击更换图片（≤5MB）</p>
    </div>

    <div class="fields">
      <label>名称
        <input v-model="form.name" type="text" placeholder="如：灰色针织开衫" required>
      </label>
      <div class="row">
        <label>部位
          <select v-model="form.slot">
            <option v-for="s in SLOTS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <label>颜色
          <select v-model="form.color">
            <option v-for="c in COLORS" :key="c" :value="c">{{ COLOR_LABELS[c] }}</option>
          </select>
        </label>
      </div>
      <div class="row">
        <label>季节
          <select v-model="form.season">
            <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <label>场合
          <select v-model="form.occasion">
            <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </label>
      </div>
      <label>层级标签（用于智能推荐叠穿）
        <select v-model="form.layer">
          <option v-for="l in LAYERS" :key="l.value" :value="l.value">{{ l.label }}</option>
        </select>
      </label>
      <p v-if="error" class="error">{{ error }}</p>
      <div class="actions">
        <button type="button" class="ghost" @click="emit('cancel')">取消</button>
        <button type="submit" class="primary" :disabled="loading">{{ loading ? '保存中…' : '保存' }}</button>
      </div>
    </div>
  </form>
</template>

<style scoped>
.form { display: grid; grid-template-columns: 180px 1fr; gap: 24px; }
.upload { text-align: center; }
.preview {
  display: grid; place-items: center; width: 100%; aspect-ratio: 3/4; cursor: pointer;
  background: var(--brand-soft) center/cover no-repeat; border: 1px dashed var(--brand);
  border-radius: 14px; color: var(--brand); font-size: 14px;
}
.tip { font-size: 12px; color: var(--muted); }
.fields label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 14px; }
.fields input, .fields select {
  display: block; width: 100%; margin-top: 6px; padding: 10px 12px;
  border: 1px solid var(--line); border-radius: 9px; font-size: 14px; background: #fff;
}
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.error { color: #c0392b; font-size: 13px; }
.actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
button { border: 0; border-radius: 9px; padding: 10px 22px; font-size: 14px; font-weight: 600; }
.ghost { background: var(--brand-soft); color: var(--brand); }
.primary { background: var(--brand); color: #fff; }
.primary:disabled { opacity: 0.6; }
@media (max-width: 600px) { .form { grid-template-columns: 1fr; } .upload { max-width: 200px; margin: 0 auto; } }
</style>
