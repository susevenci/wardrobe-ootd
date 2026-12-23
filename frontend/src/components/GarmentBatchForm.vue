<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { garmentsApi } from '@/api/garments'
import { aiApi } from '@/api/ai'
import { estimateGarment } from '@/utils/garment-estimate'
import { compressImageFile } from '@/utils/image-compress'
import { SLOTS, COLORS, COLOR_LABELS, SEASONS, OCCASIONS, LAYERS } from '@/constants'
import ImageCleanupDialog from '@/components/ImageCleanupDialog.vue'
import BaseIcon from '@/components/BaseIcon.vue'

const emit = defineEmits(['saved', 'cancel'])

const FIELDS = ['name', 'slot', 'color', 'season', 'occasion', 'layer']
const BULK_FIELDS = ['slot', 'color', 'season', 'occasion', 'layer']

const rows = ref([])
const bulk = reactive({ slot: '', color: '', season: '', occasion: '', layer: '' })
const aiAvailable = ref(false)
const aiEnabled = ref(true)
const saving = ref(false)
const savedCount = ref(0)
const dragging = ref(false)
const fileInput = ref(null)
const cleanupRow = ref(null)
const cleanupSource = ref(null)

let keySeed = 0
const previewUrls = new Set()
const aiQueue = []
let aiRunning = 0

onMounted(async () => {
  try {
    const res = await aiApi.getSettings()
    aiAvailable.value = Boolean(res?.data?.enabled)
  } catch {
    aiAvailable.value = false
  }
})

onBeforeUnmount(() => {
  for (const u of previewUrls) {
    try { URL.revokeObjectURL(u) } catch { /* ignore */ }
  }
  previewUrls.clear()
})

const aiPendingCount = computed(() => rows.value.filter((r) => r.status === 'ai-pending').length)
const pendingRows = computed(() => rows.value.filter((r) => r.status !== 'saved' && r.status !== 'saving'))
const failedRows = computed(() => rows.value.filter((r) => r.status === 'error'))
const saveLabel = computed(() => {
  if (saving.value) return `保存中 ${savedCount.value}/${rows.value.length}`
  if (!rows.value.length) return '全部保存 (0)'
  if (!pendingRows.value.length) return '已全部保存'
  if (failedRows.value.length) return `重试失败项 (${pendingRows.value.length})`
  return `全部保存 (${rows.value.length})`
})

function statusText(row) {
  if (row.status === 'saving') return '保存中…'
  if (row.status === 'saved') return '已保存'
  if (row.status === 'error') return `保存失败：${row.error || '未知错误'}`
  if (row.status === 'ai-pending') return 'AI 识别中…'
  if (row.status === 'ai') return 'AI 识别'
  if (row.status === 'ai-failed') return 'AI 失败·本地估算'
  return row.slotConfident === false ? '待确认' : '本地估算'
}

function pick() {
  fileInput.value?.click()
}

function onPick(e) {
  addFiles(e.target.files)
  e.target.value = ''
}

function onDrop(e) {
  dragging.value = false
  addFiles(e.dataTransfer?.files)
}

function makeRow(file) {
  return reactive({
    key: `row-${++keySeed}`,
    file,
    preview: '',
    name: '',
    slot: 'top',
    color: 'other',
    season: 'all',
    occasion: 'all',
    layer: 'na',
    slotConfident: false,
    status: 'local',
    error: '',
    edited: { name: false, slot: false, color: false, season: false, occasion: false, layer: false },
    _estimating: null,
    _aiDone: false,
    _frozen: false,
  })
}

async function addFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith('image/'))
  if (!files.length) return

  const newRows = files.map((f) => {
    const row = makeRow(f)
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        const url = URL.createObjectURL(f)
        row.preview = url
        previewUrls.add(url)
      } catch { /* ignore */ }
    }
    return row
  })
  rows.value.push(...newRows)

  const estimateJobs = newRows.map(async (row) => {
    try {
      const compressed = await compressImageFile(row.file).catch(() => row.file)
      row.file = compressed
      const est = await estimateGarment(compressed)
      if (!row.edited.name) row.name = est.name
      if (!row.edited.slot) {
        row.slot = est.slot
        row.slotConfident = est.slotConfident
      }
      if (!row.edited.color) row.color = est.color
      if (!row.edited.season) row.season = est.season
      if (!row.edited.occasion) row.occasion = est.occasion
      if (!row.edited.layer) row.layer = est.layer
      row.status = 'local'
    } catch {
      if (!row.name) row.name = '未命名衣物'
      row.status = 'local'
    }
  })
  newRows.forEach((row, i) => { row._estimating = estimateJobs[i] })
  await Promise.all(estimateJobs)

  if (aiAvailable.value && aiEnabled.value) {
    aiQueue.push(...newRows)
    runAiQueue()
  }
}

function runAiQueue() {
  if (!aiAvailable.value || !aiEnabled.value) return
  while (aiRunning < 2 && aiQueue.length) {
    const row = aiQueue.shift()
    if (!rows.value.includes(row) || row.status === 'saved' || row.status === 'saving') continue
    aiRunning++
    recognizeRow(row).finally(() => {
      aiRunning--
      runAiQueue()
    })
  }
}

async function recognizeRow(row) {
  if (row._aiDone) return
  row._aiDone = true
  if (row._frozen) return
  row.status = 'ai-pending'
  const settleGuard = () => row._frozen || row.status === 'saved' || row.status === 'saving'
  try {
    await row._estimating
    const fd = new FormData()
    fd.append('image', row.file, row.file.name || 'image.jpg')
    const res = await aiApi.recognize(fd)
    if (settleGuard()) return
    const data = res?.data || {}
    for (const field of FIELDS) {
      if (data[field] !== undefined && data[field] !== '' && !row.edited[field]) {
        row[field] = data[field]
      }
    }
    row.slotConfident = true
    row.status = 'ai'
    row.error = ''
  } catch (e) {
    if (settleGuard()) return
    row.status = 'ai-failed'
    row.error = e.message || ''
  }
}

watch(aiEnabled, (on) => {
  if (on && aiAvailable.value) {
    for (const row of rows.value) {
      if (row.status === 'local' || row.status === 'ai-failed') {
        row._aiDone = false
        aiQueue.push(row)
      }
    }
    runAiQueue()
  }
})

function applyAll() {
  for (const row of rows.value) {
    for (const field of BULK_FIELDS) {
      if (bulk[field]) {
        row[field] = bulk[field]
        row.edited[field] = true
      }
    }
  }
}

function removeRow(row) {
  const idx = rows.value.indexOf(row)
  if (idx >= 0) rows.value.splice(idx, 1)
  if (cleanupRow.value === row) closeRowCleanup()
  if (row.preview) {
    try { URL.revokeObjectURL(row.preview) } catch { /* ignore */ }
    previewUrls.delete(row.preview)
  }
}

async function openRowCleanup(row) {
  // 等压缩/本地估算结束，避免清理结果被 addFiles 回写的 row.file 覆盖。
  try { await row._estimating } catch { /* ignore */ }
  // 等待期间该行可能已被移除，不能打开无对应行的幽灵对话框。
  if (!rows.value.includes(row)) return
  cleanupSource.value = row.file
  cleanupRow.value = row
}

function closeRowCleanup() {
  cleanupRow.value = null
  cleanupSource.value = null
}

function onRowCleanupConfirm(file) {
  const row = cleanupRow.value
  if (!row || !rows.value.includes(row)) return
  row.file = file
  if (row.preview) {
    try { URL.revokeObjectURL(row.preview) } catch { /* ignore */ }
    previewUrls.delete(row.preview)
    row.preview = ''
  }
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const url = URL.createObjectURL(file)
      row.preview = url
      previewUrls.add(url)
    } catch {
      // 预览生成失败不影响保存清理后的文件
    }
  }
  closeRowCleanup()
}

async function runPool(items, limit, worker) {
  let idx = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const cur = items[idx++]
      await worker(cur)
    }
  })
  await Promise.all(runners)
}

async function save() {
  if (saving.value) return
  const targets = pendingRows.value.slice()
  if (!targets.length) return
  saving.value = true
  savedCount.value = 0
  try {
    await runPool(targets, 2, async (row) => {
      try {
        await row._estimating
      } catch { /* ignore */ }
      row._frozen = true
      row.status = 'saving'
      row.error = ''
      try {
        const fd = new FormData()
        fd.append('name', (row.name || '').trim() || '未命名衣物')
        fd.append('slot', row.slot)
        fd.append('color', row.color)
        fd.append('season', row.season)
        fd.append('occasion', row.occasion)
        fd.append('layer', row.layer)
        fd.append('image', row.file, row.file.name || 'image.jpg')
        await garmentsApi.create(fd)
        row.status = 'saved'
        savedCount.value++
      } catch (e) {
        row.status = 'error'
        row.error = e.message || '保存失败'
      }
    })
    if (rows.value.length && rows.value.every((r) => r.status === 'saved')) {
      emit('saved')
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="batch">
    <input
      ref="fileInput"
      class="file-input"
      type="file"
      accept="image/*"
      multiple
      @change="onPick"
    >

    <div
      class="batch-dropzone"
      :class="{ dragging }"
      @click="pick"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="dz-icon"><BaseIcon name="upload" size="30px" /></span>
      <p class="dz-title">把衣服图片拖到这里，或点击选择（可多选）</p>
      <p class="dz-tip">支持一次选多张，每张 ≤5MB；会自动填好名称、颜色、部位等标签</p>
    </div>

    <label v-if="aiAvailable" class="ai-toggle">
      <input v-model="aiEnabled" type="checkbox"> 用 AI 识别标签（在本地估算基础上再调大模型，更准但慢一些）
    </label>

    <template v-if="rows.length">
      <div class="batch-toolbar">
        <span class="bulk-label">统一设置</span>
        <select v-model="bulk.slot" data-bulk="slot">
          <option value="">部位</option>
          <option v-for="s in SLOTS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
        <select v-model="bulk.color" data-bulk="color">
          <option value="">颜色</option>
          <option v-for="c in COLORS" :key="c" :value="c">{{ COLOR_LABELS[c] }}</option>
        </select>
        <select v-model="bulk.season" data-bulk="season">
          <option value="">季节</option>
          <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
        <select v-model="bulk.occasion" data-bulk="occasion">
          <option value="">场合</option>
          <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <select v-model="bulk.layer" data-bulk="layer">
          <option value="">层级</option>
          <option v-for="l in LAYERS" :key="l.value" :value="l.value">{{ l.label }}</option>
        </select>
        <button type="button" class="btn btn-soft btn-sm" @click="applyAll">
          <BaseIcon name="check" size="15px" />
          <span>应用到全部</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" @click="pick">
          <BaseIcon name="plus" size="15px" />
          <span>继续添加图片</span>
        </button>
      </div>

      <div class="batch-list">
        <div v-for="row in rows" :key="row.key" class="batch-row">
          <div class="thumb">
            <img v-if="row.preview" class="thumb-img" :src="row.preview" alt="">
          </div>
          <div class="row-fields">
            <input
              v-model="row.name"
              class="name-input"
              type="text"
              placeholder="名称"
              @input="row.edited.name = true"
            >
            <div class="row-selects">
              <select v-model="row.slot" data-field="slot" @change="row.edited.slot = true">
                <option v-for="s in SLOTS" :key="s.value" :value="s.value">{{ s.label }}</option>
              </select>
              <select v-model="row.color" data-field="color" @change="row.edited.color = true">
                <option v-for="c in COLORS" :key="c" :value="c">{{ COLOR_LABELS[c] }}</option>
              </select>
              <select v-model="row.season" data-field="season" @change="row.edited.season = true">
                <option v-for="s in SEASONS" :key="s.value" :value="s.value">{{ s.label }}</option>
              </select>
              <select v-model="row.occasion" data-field="occasion" @change="row.edited.occasion = true">
                <option v-for="o in OCCASIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
              <select v-model="row.layer" data-field="layer" @change="row.edited.layer = true">
                <option v-for="l in LAYERS" :key="l.value" :value="l.value">{{ l.label }}</option>
              </select>
            </div>
          </div>
          <span class="status-badge" :class="`st-${row.status}`">{{ statusText(row) }}</span>
          <button
            type="button"
            class="row-clean-btn"
            :disabled="saving || row.status === 'saved' || row.status === 'saving'"
            :aria-label="`清理「${row.name}」的图片`"
            @click="openRowCleanup(row)"
          >
            <BaseIcon name="magic-wand" size="14px" />
            <span>清理</span>
          </button>
          <button
            type="button"
            class="remove-btn"
            aria-label="移除该行"
            title="移除"
            @click="removeRow(row)"
          >
            <BaseIcon name="close" size="16px" />
          </button>
        </div>
      </div>
    </template>

    <p v-else class="batch-empty-tip">还没有选择图片</p>

    <div class="batch-footer">
      <span class="batch-count">
        共 {{ rows.length }} 件
        <template v-if="aiAvailable && aiEnabled && aiPendingCount"> · AI 识别中 {{ aiPendingCount }} 件</template>
      </span>
      <button type="button" class="btn btn-ghost" @click="emit('cancel')">
        <BaseIcon name="close" size="16px" />
        <span>取消</span>
      </button>
      <button
        type="button"
        class="btn"
        :disabled="saving || !rows.length || !pendingRows.length"
        @click="save"
      >
        <BaseIcon :name="saving ? 'refresh' : 'save'" size="16px" :class="{ spin: saving }" />
        <span>{{ saveLabel }}</span>
      </button>
    </div>

    <ImageCleanupDialog
      :open="Boolean(cleanupRow)"
      :source="cleanupSource"
      @confirm="onRowCleanupConfirm"
      @cancel="closeRowCleanup"
    />
  </div>
</template>

<style scoped>
.batch {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.batch-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 16px;
  border: 1.5px dashed var(--brand);
  border-radius: var(--radius-lg);
  background: var(--brand-soft);
  text-align: center;
  cursor: pointer;
  transition: background-color var(--dur-base), transform var(--dur-base) var(--ease-out);
}

.batch-dropzone:hover,
.batch-dropzone.dragging {
  background: #ebd3c5;
  transform: translateY(-2px);
}

.dz-icon {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--surface);
  color: var(--brand);
  box-shadow: var(--shadow-sm);
}

.dz-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}

.dz-tip {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}

.batch-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}

.bulk-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
}

.batch-toolbar select,
.row-selects select,
.name-input {
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--surface);
  font-size: 13px;
  padding: 7px 9px;
  color: var(--ink);
}

.batch-toolbar select:focus,
.row-selects select:focus,
.name-input:focus {
  outline: none;
  border-color: var(--brand);
  box-shadow: var(--focus-ring);
}

.ai-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--brand);
  cursor: pointer;
  padding: 0 4px;
}

.ai-toggle input {
  margin: 0;
  accent-color: var(--brand);
}

.batch-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 50vh;
  overflow: auto;
  padding-right: 2px;
}

.batch-row {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}

.thumb {
  width: 52px;
  aspect-ratio: 3 / 4;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  overflow: hidden;
}

.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.row-fields {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.name-input {
  width: 100%;
  box-sizing: border-box;
  font-size: 14px;
}

.row-selects {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.status-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: var(--radius-pill);
  background: var(--surface-2);
  color: var(--muted);
  white-space: nowrap;
}

.status-badge.st-ai,
.status-badge.st-saved {
  background: var(--success-soft);
  color: var(--success);
}

.status-badge.st-ai-failed {
  background: var(--olive-soft);
  color: var(--olive);
}

.status-badge.st-error {
  background: var(--danger-soft);
  color: var(--danger);
  white-space: normal;
  max-width: 180px;
}

.row-clean-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--brand-soft);
  color: var(--brand-strong);
  font-size: 12px;
  white-space: nowrap;
}

.row-clean-btn:hover:not(:disabled) {
  border-color: var(--brand);
}

.row-clean-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.remove-btn {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 0;
  background: transparent;
  color: var(--muted);
  border-radius: 50%;
}

.remove-btn:hover {
  background: var(--danger-soft);
  color: var(--danger);
}

.batch-empty-tip {
  text-align: center;
  color: var(--muted);
  font-size: 13px;
  margin: 4px 0;
}

.batch-footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--line-strong);
}

.batch-count {
  margin-right: auto;
  font-size: 13px;
  color: var(--muted);
}

@media (max-width: 640px) {
  .batch-row {
    grid-template-columns: 44px minmax(0, 1fr) auto auto;
  }

  .thumb { grid-column: 1; grid-row: 1; }
  .row-fields { grid-column: 2; grid-row: 1; }
  .status-badge { grid-column: 2; grid-row: 2; justify-self: start; }
  .row-clean-btn { grid-column: 3; grid-row: 1; }
  .remove-btn { grid-column: 4; grid-row: 1; }
}
</style>