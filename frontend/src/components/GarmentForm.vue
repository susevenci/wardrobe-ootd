<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount } from 'vue'
import { garmentsApi } from '@/api/garments'
import { aiApi } from '@/api/ai'
import { estimateGarment } from '@/utils/garment-estimate'
import { compressImageFile } from '@/utils/image-compress'
import { SLOTS, SEASONS, OCCASIONS, LAYERS, COLORS, COLOR_LABELS } from '@/constants'
import { resolveImageUrl } from '@/utils/image'
import ImageCleanupDialog from '@/components/ImageCleanupDialog.vue'
import BaseIcon from '@/components/BaseIcon.vue'

const props = defineProps({
  garment: { type: Object, default: null },
})
const emit = defineEmits(['saved', 'cancel'])

const FIELDS = ['name', 'slot', 'color', 'season', 'occasion', 'layer']

const empty = () => ({
  name: '', slot: 'top', color: 'white', season: 'all', occasion: 'all', layer: 'na',
})

const form = ref(empty())
const image = ref(null)
const preview = ref('')
const error = ref('')
const loading = ref(false)
const touched = reactive({ name: false, slot: false, color: false, season: false, occasion: false, layer: false })
const aiEnabled = ref(false)
const aiBusy = ref(false)
const aiMsg = ref('')
const cleanupOpen = ref(false)
const cleanupSource = ref(null)

// 只记录本组件创建的 blob URL；服务端图片 URL 不在此管理。
let ownedPreviewUrl = null
// 选图压缩可能在清理确认之后才返回，用代际令牌作废过期结果。
let imageSeq = 0

function revokeOwnedPreview() {
  if (!ownedPreviewUrl) return
  try { URL.revokeObjectURL(ownedPreviewUrl) } catch { /* ignore */ }
  ownedPreviewUrl = null
}

function setOwnedPreview(file) {
  revokeOwnedPreview()
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    preview.value = ''
    return
  }
  try {
    const url = URL.createObjectURL(file)
    ownedPreviewUrl = url
    preview.value = url
  } catch {
    preview.value = ''
  }
}

function closeCleanup() {
  cleanupOpen.value = false
  cleanupSource.value = null
}

function resetTouched() {
  for (const f of FIELDS) touched[f] = false
}

watch(
  () => props.garment,
  (g) => {
    revokeOwnedPreview()
    form.value = g
      ? { name: g.name, slot: g.slot, color: g.color, season: g.season, occasion: g.occasion, layer: g.layer }
      : empty()
    preview.value = resolveImageUrl(g?.image_url)
    image.value = null
    error.value = ''
    aiMsg.value = ''
    resetTouched()
  },
  { immediate: true },
)

onMounted(async () => {
  try {
    const res = await aiApi.getSettings()
    aiEnabled.value = Boolean(res?.data?.enabled)
  } catch {
    aiEnabled.value = false
  }
})

onBeforeUnmount(revokeOwnedPreview)

async function onImageChange(e) {
  const file = e.target.files[0]
  if (!file) return
  const seq = ++imageSeq
  setOwnedPreview(file)
  const compressed = await compressImageFile(file).catch(() => file)
  if (seq !== imageSeq) return
  image.value = compressed
  if (!props.garment) await autoEstimate(compressed)
}

function openCleanup() {
  cleanupSource.value = image.value || preview.value
  cleanupOpen.value = true
}

function onCleanupConfirm(file) {
  imageSeq++
  closeCleanup()
  image.value = file
  setOwnedPreview(file)
}

async function autoEstimate(file) {
  try {
    const est = await estimateGarment(file)
    const f = form.value
    if (!touched.name) f.name = est.name
    if (!touched.slot) f.slot = est.slot
    if (!touched.color) f.color = est.color
    if (!touched.season) f.season = est.season
    if (!touched.occasion) f.occasion = est.occasion
    if (!touched.layer) f.layer = est.layer
  } catch {
    // 估算失败不影响手动填写
  }
}

async function recognize() {
  if (!image.value || aiBusy.value) return
  aiBusy.value = true
  aiMsg.value = ''
  error.value = ''
  try {
    const fd = new FormData()
    fd.append('image', image.value, image.value.name || 'image.jpg')
    const res = await aiApi.recognize(fd)
    const data = res?.data || {}
    const f = form.value
    for (const field of FIELDS) {
      if (data[field] !== undefined && data[field] !== '') {
        f[field] = data[field]
        touched[field] = true
      }
    }
    aiMsg.value = '已用 AI 填好标签'
  } catch (e) {
    error.value = e.message
  } finally {
    aiBusy.value = false
  }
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
    if (image.value) fd.append('image', image.value, image.value.name || 'image.jpg')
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
      <label
        class="preview"
        :style="preview ? { backgroundImage: `url(${preview})` } : {}"
      >
        <span v-if="!preview" class="upload-placeholder">
          <BaseIcon name="upload" size="28px" />
          <span>点击上传图片</span>
        </span>
        <input type="file" accept="image/*" @change="onImageChange" hidden />
      </label>
      <button
        type="button"
        class="btn btn-soft btn-sm cleanup-btn"
        :disabled="!preview"
        @click="openCleanup"
      >
        <BaseIcon name="magic-wand" size="16px" />
        <span>清理图片</span>
      </button>
      <p class="tip">点击更换图片（≤5MB），会自动估算标签；可点「清理图片」去底、去文字水印</p>
      <button
        v-if="aiEnabled && image"
        type="button"
        class="btn btn-soft btn-sm ai-btn"
        :disabled="aiBusy"
        @click="recognize"
      >
        <BaseIcon :name="aiBusy ? 'refresh' : 'magic-wand'" size="16px" :class="{ spin: aiBusy }" />
        <span>{{ aiBusy ? 'AI 识别中…' : 'AI 识别标签' }}</span>
      </button>
      <p v-if="aiMsg" class="ai-msg">
        <BaseIcon name="check" size="14px" />
        <span>{{ aiMsg }}</span>
      </p>
    </div>

    <div class="fields">
      <div class="field">
        <label class="field-label" for="garment-name">名称</label>
        <input
          id="garment-name"
          v-model="form.name"
          type="text"
          placeholder="如：灰色针织开衫"
          required
          @input="touched.name = true"
        />
      </div>
      <div class="row">
        <div class="field">
          <label class="field-label" for="garment-slot">部位</label>
          <select id="garment-slot" v-model="form.slot" @change="touched.slot = true">
            <option v-for="s in SLOTS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="garment-color">颜色</label>
          <select id="garment-color" v-model="form.color" @change="touched.color = true">
            <option v-for="c in COLORS" :key="c" :value="c">{{ COLOR_LABELS[c] }}</option>
          </select>
        </div>
      </div>
      <div class="row">
        <div class="field">
          <label class="field-label" for="garment-season">季节</label>
          <select id="garment-season" v-model="form.season" @change="touched.season = true">
            <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="garment-occasion">场合</label>
          <select id="garment-occasion" v-model="form.occasion" @change="touched.occasion = true">
            <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="garment-layer">层级标签（用于智能推荐叠穿）</label>
        <select id="garment-layer" v-model="form.layer" @change="touched.layer = true">
          <option v-for="l in LAYERS" :key="l.value" :value="l.value">{{ l.label }}</option>
        </select>
      </div>
      <p v-if="error" class="notice is-error">
        <BaseIcon name="warning" size="16px" />
        <span>{{ error }}</span>
      </p>
      <div class="actions">
        <button type="button" class="btn btn-ghost" @click="emit('cancel')">
          <BaseIcon name="close" size="16px" />
          <span>取消</span>
        </button>
        <button type="submit" class="btn" :disabled="loading">
          <BaseIcon :name="loading ? 'refresh' : 'save'" size="16px" :class="{ spin: loading }" />
          <span>{{ loading ? '保存中…' : '保存' }}</span>
        </button>
      </div>
    </div>

    <ImageCleanupDialog
      :open="cleanupOpen"
      :source="cleanupSource"
      @confirm="onCleanupConfirm"
      @cancel="closeCleanup"
    />
  </form>
</template>

<style scoped>
.form {
  display: grid;
  grid-template-columns: 190px 1fr;
  gap: 24px;
}

.upload {
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: center;
}

.preview {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 3 / 4;
  cursor: pointer;
  background: var(--brand-soft) center/contain no-repeat;
  border: 1.5px dashed var(--brand);
  border-radius: var(--radius-lg);
  color: var(--brand);
  font-size: 14px;
  transition: border-color var(--dur-base), background-color var(--dur-base);
}

.preview:hover {
  background-color: #ebd6c8;
}

.upload-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.cleanup-btn,
.ai-btn {
  width: 100%;
}

.tip {
  font-size: 12px;
  line-height: 1.6;
  color: var(--muted);
}

.ai-msg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 12px;
  color: var(--success);
}

.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}

@media (max-width: 600px) {
  .form {
    grid-template-columns: 1fr;
  }

  .upload {
    max-width: 220px;
    margin: 0 auto;
  }
}
</style>