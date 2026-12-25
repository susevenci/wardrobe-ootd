<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  EXPORT_MAX_SIDE,
  applyMasksToImageData,
  buildManualMask,
  chooseExportSide,
  cleanFileName,
  cropToBounds,
  foregroundBBox,
  keepMainSubject,
  removeBackgroundMask,
} from '@/utils/image-cleanup'
import BaseIcon from '@/components/BaseIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  source: { type: [File, String, null], default: null },
  title: { type: String, default: '清理图片' },
})
const emit = defineEmits(['confirm', 'cancel'])

const working = ref(null)
const baseMask = ref(null)
const ops = ref([])
const cursor = ref(0)
const tool = ref('eraser')
const brush = ref(36)
const keepMain = ref(true)
const loading = ref(false)
const error = ref('')
const statusText = ref('')
const drag = ref(null)
const hasForeground = ref(false)
const previewRef = ref(null)
const lassoPoints = ref([])
const lassoCursor = ref(null)

let loadSeq = 0
let currentImage = null
let objectUrl = ''
let previousOverflow = ''
let overflowLocked = false

const canConfirm = computed(
  () =>
    Boolean(working.value) &&
    !loading.value &&
    hasForeground.value &&
    cursor.value >= 0 &&
    cursor.value <= ops.value.length &&
    !error.value,
)

function restoreOverflow() {
  if (!overflowLocked || typeof document === 'undefined') return
  document.body.style.overflow = previousOverflow
  overflowLocked = false
}

watch(
  () => props.open,
  (open) => {
    if (typeof document === 'undefined') return
    if (open) {
      if (!overflowLocked) {
        previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        overflowLocked = true
      }
    } else {
      restoreOverflow()
    }
  },
  { immediate: true },
)

function releaseObjectUrl() {
  if (!objectUrl) return
  try {
    URL.revokeObjectURL?.(objectUrl)
  } catch {
    // 浏览器不支持或 URL 已失效时无需处理。
  }
  objectUrl = ''
}

function resetState() {
  working.value = null
  baseMask.value = null
  ops.value = []
  cursor.value = 0
  drag.value = null
  lassoPoints.value = []
  lassoCursor.value = null
  loading.value = false
  error.value = ''
  statusText.value = ''
  hasForeground.value = false
}

function failLoad(source, reason = 'load') {
  releaseObjectUrl()
  loading.value = false
  working.value = null
  baseMask.value = null
  ops.value = []
  cursor.value = 0
  drag.value = null
  hasForeground.value = false
  statusText.value = ''
  if (reason === 'context') {
    error.value = '无法初始化画布'
  } else {
    error.value =
      typeof source === 'string'
        ? '图片来自网络，无法读取像素；请重新选择本地原图'
        : '图片加载失败，请换一张图片'
  }
}

function getContext(canvas) {
  try {
    return canvas?.getContext?.('2d', { willReadFrequently: true }) || null
  } catch {
    return null
  }
}

function load() {
  const seq = ++loadSeq
  if (currentImage) {
    currentImage.onload = null
    currentImage.onerror = null
    currentImage = null
  }
  releaseObjectUrl()
  resetState()

  if (!props.open) return

  const source = props.source
  if (source === null || source === undefined || source === '') {
    statusText.value = '请先选择图片'
    return
  }

  loading.value = true
  statusText.value = '正在读取图片…'

  let url
  try {
    if (typeof source === 'string') {
      url = source
    } else {
      if (typeof URL.createObjectURL !== 'function') throw new Error('无法创建本地预览')
      url = URL.createObjectURL(source)
      objectUrl = url
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    currentImage = img
    img.onload = () => {
      if (seq !== loadSeq) return
      try {
        const naturalWidth = img.naturalWidth || img.width
        const naturalHeight = img.naturalHeight || img.height
        if (!naturalWidth || !naturalHeight) throw new Error('图片尺寸无效')

        const scale = Math.min(1, EXPORT_MAX_SIDE / Math.max(naturalWidth, naturalHeight))
        const width = Math.max(1, Math.round(naturalWidth * scale))
        const height = Math.max(1, Math.round(naturalHeight * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = getContext(canvas)
        if (!ctx) {
          failLoad(source, 'context')
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        const imageData = ctx.getImageData(0, 0, width, height)
        releaseObjectUrl()

        working.value = { canvas, ctx, imageData, width, height, maxSide: EXPORT_MAX_SIDE }
        baseMask.value = new Uint8Array(width * height)
        loading.value = false
        error.value = ''
        runAuto()
        void nextTick(() => renderPreview())
      } catch {
        failLoad(source)
      }
    }
    img.onerror = () => {
      if (seq === loadSeq) failLoad(source)
    }
    img.src = url
  } catch {
    releaseObjectUrl()
    failLoad(source)
  }
}

watch(() => [props.open, props.source], load, { immediate: true })

function putImageDataCompat(ctx, data, width, height) {
  try {
    if (typeof ImageData !== 'undefined') {
      ctx.putImageData(new ImageData(data, width, height), 0, 0)
      return
    }
  } catch {
    // 浏览器对 ImageData 构造参数不一致时回退到 createImageData。
  }
  const imageData = ctx.createImageData(width, height)
  imageData.data.set(data)
  ctx.putImageData(imageData, 0, 0)
}

function syncHasForeground(manualMask) {
  const job = working.value
  if (!job || !baseMask.value) {
    hasForeground.value = false
    return
  }
  const total = job.width * job.height
  for (let i = 0; i < total; i++) {
    if (baseMask.value[i] !== 1 && manualMask[i] !== 1) {
      hasForeground.value = true
      return
    }
  }
  hasForeground.value = false
}

function drawDrag(ctx) {
  // 套索进行中：绘制顶点折线与橡皮筋预览
  const pts = lassoPoints.value
  if (pts.length) {
    ctx.save()
    ctx.strokeStyle = 'rgba(154, 82, 56, 0.95)'
    ctx.lineWidth = Math.max(2, (working.value?.width || 640) / 320)
    ctx.setLineDash([8, 6])
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
    if (lassoCursor.value) ctx.lineTo(lassoCursor.value.x, lassoCursor.value.y)
    if (pts.length >= 3) ctx.closePath()
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#fff8ee'
    for (const p of pts) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, Math.max(4, (working.value?.width || 640) / 160), 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  const current = drag.value
  if (!current) return
  const erasing = current.type === 'erase' || current.type === 'rect'
  const keeping = current.type === 'keep-rect'
  ctx.save()
  ctx.fillStyle = erasing
    ? 'rgba(255, 96, 64, 0.2)'
    : keeping
      ? 'rgba(95, 102, 72, 0.22)'
      : 'rgba(48, 176, 128, 0.22)'
  ctx.strokeStyle = erasing
    ? 'rgba(198, 58, 32, 0.85)'
    : keeping
      ? 'rgba(95, 102, 72, 0.95)'
      : 'rgba(24, 132, 94, 0.85)'
  ctx.lineWidth = erasing ? 2 : 1.5

  if (current.type === 'rect' || keeping) {
    const x = Math.min(current.start.x, current.current.x)
    const y = Math.min(current.start.y, current.current.y)
    const w = Math.abs(current.current.x - current.start.x)
    const h = Math.abs(current.current.y - current.start.y)
    ctx.fillRect(x, y, w, h)
    ctx.strokeRect(x, y, w, h)
    ctx.restore()
    return
  }

  const points = current.points || []
  if (!points.length) {
    ctx.restore()
    return
  }
  ctx.lineWidth = current.radius * 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
  if (points.length === 1) ctx.lineTo(points[0].x + 0.01, points[0].y + 0.01)
  ctx.stroke()
  ctx.restore()
}

function renderPreview() {
  const job = working.value
  if (!job || !baseMask.value) return

  const manualMask = buildManualMask(job.width, job.height, ops.value, cursor.value)
  syncHasForeground(manualMask)
  const out = applyMasksToImageData(
    job.imageData.data,
    job.width,
    job.height,
    baseMask.value,
    manualMask,
  )

  const canvas = previewRef.value
  const ctx = getContext(canvas)
  if (!canvas || !ctx) return
  canvas.width = job.width
  canvas.height = job.height
  putImageDataCompat(ctx, out, job.width, job.height)
  try {
    drawDrag(ctx)
  } catch {
    // 叠加预览失败不影响已生成的遮罩结果。
  }
}

function runAuto() {
  const job = working.value
  if (!job) return
  const res = removeBackgroundMask(job.width, job.height, job.imageData.data)
  if (!res.ok) {
    baseMask.value = new Uint8Array(job.width * job.height)
    statusText.value = '自动去底没把握，已保留原图，可用橡皮擦手动清理'
  } else {
    baseMask.value = keepMain.value
      ? keepMainSubject(res.mask, job.width, job.height)
      : new Uint8Array(res.mask)
    statusText.value = '已自动去底并剔除零散小元素，可用橡皮擦微调'
  }
  ops.value = []
  cursor.value = 0
  drag.value = null
  error.value = ''
  renderPreview()
}

function restoreOriginal() {
  const job = working.value
  if (!job) return
  baseMask.value = new Uint8Array(job.width * job.height)
  ops.value = []
  cursor.value = 0
  drag.value = null
  error.value = ''
  statusText.value = '已恢复原图，请用橡皮擦手动清理'
  renderPreview()
}

function toImagePoint(e) {
  const job = working.value
  const canvas = previewRef.value
  if (!job || !canvas) return null
  const rect = canvas.getBoundingClientRect?.()
  if (!rect || !rect.width || !rect.height) return null
  const rawX = (Number(e.clientX) || 0) - rect.left
  const rawY = (Number(e.clientY) || 0) - rect.top
  return {
    x: Math.max(0, Math.min(job.width, rawX * (job.width / rect.width))),
    y: Math.max(0, Math.min(job.height, rawY * (job.height / rect.height))),
  }
}

function releasePointer(e) {
  try {
    previewRef.value?.releasePointerCapture?.(e.pointerId)
  } catch {
    // 指针已释放时无需处理。
  }
}

function closeLasso() {
  const points = lassoPoints.value
  if (points.length < 3) return
  commitOp({ type: 'keep-polygon', points: points.map((p) => ({ x: p.x, y: p.y })) })
  lassoPoints.value = []
  lassoCursor.value = null
  renderPreview()
}

function clearLasso() {
  lassoPoints.value = []
  lassoCursor.value = null
  renderPreview()
}

function addLassoPoint(e) {
  const point = toImagePoint(e)
  if (!point) return
  const points = lassoPoints.value
  // 点回起点附近即闭合（阈值按图片像素比例缩放）
  const threshold = Math.max(8, (working.value?.width || 640) * 0.018)
  if (points.length >= 3 && Math.hypot(point.x - points[0].x, point.y - points[0].y) <= threshold) {
    closeLasso()
    return
  }
  lassoPoints.value = [...points, point]
  renderPreview()
}

function selectTool(name) {
  tool.value = name
  if (name !== 'lasso') clearLasso()
}

function onPointerDown(e) {
  if (!working.value || loading.value || error.value) return
  const point = toImagePoint(e)
  if (!point) return
  if (tool.value === 'lasso') {
    addLassoPoint(e)
    return
  }
  try {
    previewRef.value?.setPointerCapture?.(e.pointerId)
  } catch {
    // jsdom 或部分浏览器不支持捕获时继续用普通事件。
  }
  if (tool.value === 'rect' || tool.value === 'keep-rect') {
    drag.value = { type: tool.value, start: point, current: point }
  } else {
    drag.value = { type: tool.value, points: [point], radius: brush.value }
  }
  renderPreview()
}

function onPointerMove(e) {
  if (tool.value === 'lasso') {
    if (lassoPoints.value.length) {
      lassoCursor.value = toImagePoint(e)
      renderPreview()
    }
    return
  }
  if (!drag.value) return
  const point = toImagePoint(e)
  if (!point) return
  if (drag.value.type === 'rect' || drag.value.type === 'keep-rect') {
    drag.value.current = point
  } else {
    const points = drag.value.points
    const last = points[points.length - 1]
    if (!last || Math.hypot(last.x - point.x, last.y - point.y) >= 0.5) points.push(point)
    else drag.value.current = point
    if (!drag.value.current) drag.value.current = point
  }
  renderPreview()
}

function onPointerUp(e) {
  const current = drag.value
  if (!current) return
  releasePointer(e)
  const point = toImagePoint(e) || current.current || current.points?.[0]
  if (current.type === 'rect' || current.type === 'keep-rect') {
    const end = point || current.start
    const x = Math.min(current.start.x, end.x)
    const y = Math.min(current.start.y, end.y)
    const w = Math.abs(end.x - current.start.x)
    const h = Math.abs(end.y - current.start.y)
    if (w > 0 && h > 0) commitOp({ type: current.type, x, y, w, h })
  } else if (current.points?.length) {
    const points = [...current.points]
    const last = points[points.length - 1]
    if (point && (!last || Math.hypot(last.x - point.x, last.y - point.y) >= 0.5)) {
      points.push(point)
    }
    commitOp({ type: current.type, points, radius: current.radius })
  }
  drag.value = null
  renderPreview()
}

function onPointerCancel(e) {
  if (!drag.value) return
  releasePointer(e)
  drag.value = null
  renderPreview()
}

function commitOp(op) {
  const next = ops.value.slice(0, cursor.value)
  next.push(op)
  ops.value = next
  cursor.value = next.length
}

function undo() {
  if (!working.value || cursor.value === 0) return
  cursor.value = Math.max(0, cursor.value - 1)
  drag.value = null
  renderPreview()
}

function redo() {
  if (!working.value || cursor.value >= ops.value.length) return
  cursor.value = Math.min(ops.value.length, cursor.value + 1)
  drag.value = null
  renderPreview()
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    try {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => resolve(blob || null), 'image/png')
        return
      }
      if (typeof canvas.toDataURL !== 'function') {
        resolve(null)
        return
      }
      const dataUrl = canvas.toDataURL('image/png')
      const binary = atob(String(dataUrl).split(',')[1] || '')
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      resolve(new Blob([bytes], { type: 'image/png' }))
    } catch {
      resolve(null)
    }
  })
}

async function confirm() {
  const seq = loadSeq
  const startedOpen = props.open
  const job = working.value
  if (!startedOpen || !job || loading.value || !canConfirm.value) return
  const isCurrentExport = () => seq === loadSeq && props.open
  loading.value = true
  error.value = ''
  try {
    const { width, height, imageData } = job
    const manualMask = buildManualMask(width, height, ops.value, cursor.value)
    const finalMask = new Uint8Array(width * height)
    for (let i = 0; i < finalMask.length; i++) {
      finalMask[i] = baseMask.value?.[i] === 1 || manualMask[i] === 1 ? 1 : 0
    }
    const bbox = foregroundBBox(finalMask, width, height, 6)
    if (!bbox) {
      statusText.value = '没有可保留的衣物内容'
      return
    }

    const finalData = applyMasksToImageData(
      imageData.data,
      width,
      height,
      baseMask.value,
      manualMask,
    )
    const cropped = cropToBounds(finalData, width, height, bbox)
    if (!cropped.width || !cropped.height) {
      statusText.value = '没有可保留的衣物内容'
      return
    }

    const exportCanvas = document.createElement('canvas')
    exportCanvas.width = cropped.width
    exportCanvas.height = cropped.height
    const exportCtx = getContext(exportCanvas)
    if (!exportCtx) throw new Error('无法初始化画布')
    putImageDataCompat(exportCtx, cropped.data, cropped.width, cropped.height)

    let blob = await canvasToBlob(exportCanvas)
    if (!isCurrentExport()) return
    if (!blob) throw new Error('导出 PNG 失败')
    const currentMaxSide = Math.max(cropped.width, cropped.height)
    const exportSide = chooseExportSide(currentMaxSide, blob.size)
    if (exportSide === null) {
      error.value = '清理后的图片过大，请换一张原图'
      return
    }
    if (exportSide !== currentMaxSide) {
      const scale = exportSide / currentMaxSide
      const smallCanvas = document.createElement('canvas')
      smallCanvas.width = Math.max(1, Math.round(cropped.width * scale))
      smallCanvas.height = Math.max(1, Math.round(cropped.height * scale))
      const smallCtx = getContext(smallCanvas)
      if (!smallCtx) throw new Error('无法初始化画布')
      smallCtx.drawImage(exportCanvas, 0, 0, smallCanvas.width, smallCanvas.height)
      blob = await canvasToBlob(smallCanvas)
      if (!isCurrentExport()) return
      if (!blob) throw new Error('导出 PNG 失败')
    }

    if (!isCurrentExport()) return
    const file = new File([blob], cleanFileName(props.source?.name || 'image'), {
      type: 'image/png',
    })
    emit('confirm', file)
    statusText.value = '已生成透明 PNG'
  } catch (err) {
    if (!isCurrentExport()) return
    error.value = err?.message === '无法初始化画布' ? '无法初始化画布' : '清理失败，请重新选择图片'
  } finally {
    if (isCurrentExport()) loading.value = false
  }
}

function cancel() {
  emit('cancel')
}

function onDialogKeydown(e) {
  if (!props.open || tool.value !== 'lasso' || !lassoPoints.value.length) return
  if (e.key === 'Enter') {
    e.preventDefault()
    closeLasso()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    clearLasso()
  }
}

onMounted(() => {
  if (typeof document !== 'undefined') document.addEventListener('keydown', onDialogKeydown)
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDialogKeydown)
  loadSeq += 1
  loadSeq += 1
  if (currentImage) {
    currentImage.onload = null
    currentImage.onerror = null
    currentImage = null
  }
  releaseObjectUrl()
  restoreOverflow()
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="cleanup-backdrop" @click.self="cancel">
      <div class="cleanup-dialog" role="dialog" aria-modal="true" :aria-label="title">
        <header class="cleanup-heading">
          <div>
            <span class="cleanup-eyebrow">ATELIER TOUCH-UP</span>
            <h2 class="cleanup-title">{{ title }}</h2>
          </div>
          <button class="cleanup-close" type="button" aria-label="关闭" @click="cancel">
            <BaseIcon name="close" size="18px" />
          </button>
        </header>

        <div class="cleanup-toolbar">
          <button
            class="cleanup-tool cleanup-tool-eraser"
            :class="{ 'is-active': tool === 'eraser' }"
            type="button"
            :aria-pressed="tool === 'eraser'"
            @click="selectTool('eraser')"
          >
            橡皮擦
          </button>
          <button
            class="cleanup-tool cleanup-tool-restore"
            :class="{ 'is-active': tool === 'restore' }"
            type="button"
            :aria-pressed="tool === 'restore'"
            @click="selectTool('restore')"
          >
            恢复
          </button>
          <button
            class="cleanup-tool cleanup-tool-rect"
            :class="{ 'is-active': tool === 'rect' }"
            type="button"
            :aria-pressed="tool === 'rect'"
            @click="selectTool('rect')"
          >
            矩形擦除
          </button>
          <button
            class="cleanup-tool cleanup-tool-keep-rect"
            :class="{ 'is-active': tool === 'keep-rect' }"
            type="button"
            :aria-pressed="tool === 'keep-rect'"
            title="拖拽框出衣服，只保留框内、删掉框外背景"
            @click="selectTool('keep-rect')"
          >
            <BaseIcon name="expand" size="14px" />
            <span>保留框</span>
          </button>
          <button
            class="cleanup-tool cleanup-tool-lasso"
            :class="{ 'is-active': tool === 'lasso' }"
            type="button"
            :aria-pressed="tool === 'lasso'"
            title="沿衣服轮廓依次点击，点回起点或双击闭合，只保留选区内"
            @click="selectTool('lasso')"
          >
            <BaseIcon name="magic-wand" size="14px" />
            <span>套索抠图</span>
          </button>

          <label class="cleanup-brush-field">
            <span>笔刷</span>
            <input
              v-model.number="brush"
              class="cleanup-brush"
              type="range"
              min="8"
              max="120"
              aria-label="笔刷大小"
            />
          </label>

          <button
            class="cleanup-history cleanup-undo"
            type="button"
            :disabled="cursor === 0"
            @click="undo"
          >
            <BaseIcon name="arrow-left" size="14px" />
            <span>撤销</span>
          </button>
          <button
            class="cleanup-history cleanup-redo"
            type="button"
            :disabled="cursor >= ops.length"
            @click="redo"
          >
            <span>重做</span>
            <BaseIcon name="arrow-right" size="14px" />
          </button>

          <label class="cleanup-keep-main">
            <input v-model="keepMain" type="checkbox" @change="runAuto" />
            只保留最大主体
          </label>

          <button class="cleanup-action cleanup-auto" type="button" @click="runAuto">
            <BaseIcon name="magic-wand" size="14px" />
            <span>重新自动去底</span>
          </button>
          <button class="cleanup-action cleanup-original" type="button" @click="restoreOriginal">
            <BaseIcon name="refresh" size="14px" />
            <span>恢复原图</span>
          </button>

          <template v-if="tool === 'lasso' && lassoPoints.length">
            <button
              class="cleanup-action cleanup-lasso-close"
              type="button"
              :disabled="lassoPoints.length < 3"
              @click="closeLasso"
            >
              <BaseIcon name="check" size="14px" />
              <span>完成抠图 ({{ lassoPoints.length }} 点)</span>
            </button>
            <button class="cleanup-action cleanup-lasso-clear" type="button" @click="clearLasso">
              <BaseIcon name="close" size="14px" />
              <span>取消套索</span>
            </button>
          </template>
        </div>

        <p v-if="tool === 'lasso'" class="cleanup-message cleanup-lasso-hint">
          套索抠图：沿衣服轮廓依次点击添加锚点，点回起点、双击或按 Enter 闭合；只保留选区内，随后可用橡皮擦/恢复修边。
        </p>

        <div class="cleanup-stage">
          <canvas
            ref="previewRef"
            class="cleanup-canvas"
            :width="working?.width || 640"
            :height="working?.height || 480"
            aria-label="图片清理预览"
            @pointerdown.prevent="onPointerDown"
            @pointermove.prevent="onPointerMove"
            @pointerup.prevent="onPointerUp"
            @pointercancel="onPointerCancel"
            @dblclick.prevent="closeLasso"
          />
        </div>

        <p v-if="error" class="cleanup-message cleanup-error">{{ error }}</p>
        <p v-else class="cleanup-message cleanup-status">{{ statusText }}</p>

        <footer class="cleanup-footer">
          <button class="cleanup-cancel" type="button" @click="cancel">
            <BaseIcon name="close" size="16px" />
            <span>取消</span>
          </button>
          <button
            class="cleanup-confirm"
            type="button"
            :disabled="!canConfirm"
            @click="confirm"
          >
            <BaseIcon :name="loading ? 'refresh' : 'check'" size="16px" :class="{ spin: loading }" />
            <span>{{ loading ? '处理中…' : '使用清理后的图片' }}</span>
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.cleanup-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 12px;
  background: rgba(43, 33, 27, 0.5);
  backdrop-filter: blur(6px);
  animation: backdrop-in 180ms ease-out;
}

.cleanup-dialog {
  width: min(780px, 100%);
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  padding: 20px 22px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  animation: modal-in 280ms var(--ease-spring);
}

.cleanup-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--line-strong);
}

.cleanup-eyebrow {
  display: inline-block;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.cleanup-title {
  margin: 4px 0 0;
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 600;
  color: var(--ink);
}

.cleanup-close {
  flex: none;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--muted);
}

.cleanup-close:hover {
  background: var(--brand-soft);
  color: var(--brand-strong);
}

.cleanup-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 14px 0 12px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}

.cleanup-tool,
.cleanup-history,
.cleanup-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--ink-soft);
  font-size: 12.5px;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}

.cleanup-tool:hover,
.cleanup-history:not(:disabled):hover,
.cleanup-action:hover {
  border-color: var(--brand, #b6765a);
  color: var(--brand, #b6765a);
}

.cleanup-tool.is-active {
  border-color: var(--brand);
  background: var(--brand);
  color: #fff8ee;
}

.cleanup-brush-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
  color: var(--muted, #7a736b);
  font-size: 12.5px;
}

.cleanup-brush {
  width: 120px;
  accent-color: var(--brand, #b6765a);
}

.cleanup-history:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.cleanup-keep-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
  color: var(--ink, #2a2622);
  font-size: 12.5px;
  cursor: pointer;
}

.cleanup-keep-main input {
  accent-color: var(--brand, #b6765a);
}

.cleanup-stage {
  display: grid;
  place-items: center;
  min-height: 260px;
  padding: 12px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-lg);
  background-color: var(--surface);
  background-image:
    linear-gradient(45deg, var(--surface-2) 25%, transparent 25%),
    linear-gradient(-45deg, var(--surface-2) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, var(--surface-2) 75%),
    linear-gradient(-45deg, transparent 75%, var(--surface-2) 75%);
  background-size: 20px 20px;
  background-position: 0 0, 0 10px, 10px -10px, -10px 0;
}

.cleanup-canvas {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 52vh;
  border-radius: 8px;
  background: transparent;
  box-shadow: 0 8px 24px rgba(40, 28, 20, 0.14);
  cursor: crosshair;
  touch-action: none;
}

.cleanup-message {
  min-height: 18px;
  margin: 10px 2px 0;
  font-size: 12.5px;
}

.cleanup-error {
  color: #b42318;
}

.cleanup-status {
  color: var(--muted, #7a736b);
}

.cleanup-lasso-hint {
  margin: 0 2px 10px;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: var(--brand-soft);
  color: var(--brand-strong);
  line-height: 1.6;
}

.cleanup-lasso-close {
  border-color: var(--brand);
  background: var(--brand);
  color: #fff8ee;
}

.cleanup-lasso-close:hover:not(:disabled) {
  background: var(--brand-strong);
  color: #fff8ee;
}

.cleanup-lasso-close:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.cleanup-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 14px;
}

.cleanup-cancel,
.cleanup-confirm {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 18px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 600;
}

.cleanup-cancel {
  background: var(--surface-2);
  color: var(--ink-soft);
}

.cleanup-cancel:hover {
  border-color: var(--brand);
  color: var(--brand-strong);
}

.cleanup-confirm {
  border-color: var(--brand);
  background: var(--brand);
  color: #fff8ee;
}

.cleanup-confirm:hover:not(:disabled) {
  background: var(--brand-strong);
}

.cleanup-confirm:disabled {
  border-color: var(--line-strong);
  background: var(--surface-2);
  color: var(--muted);
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .cleanup-backdrop,
  .cleanup-dialog {
    animation: none;
  }
}

@media (max-width: 600px) {
  .cleanup-backdrop {
    padding: 8px;
  }

  .cleanup-dialog {
    max-height: calc(100vh - 16px);
    padding: 14px;
    border-radius: 16px;
  }

  .cleanup-toolbar {
    gap: 6px;
  }

  .cleanup-brush {
    width: 100%;
    max-width: 220px;
  }

  .cleanup-footer {
    flex-wrap: wrap;
  }

  .cleanup-footer button {
    flex: 1;
  }
}
</style>
