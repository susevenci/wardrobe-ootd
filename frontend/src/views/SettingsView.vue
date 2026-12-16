<script setup>
import { ref, computed, onMounted } from 'vue'
import { aiApi } from '@/api/ai'

const saved = ref({
  enabled: false, source: 'none', base_url: '', model: '', has_api_key: false, api_key_masked: '',
})
const form = ref({ base_url: '', api_key: '', model: '' })
const models = ref([])
const loading = ref(false)
const testing = ref(false)
const saving = ref(false)
const error = ref('')
const message = ref('')
const testInfo = ref('')

const modelOptions = computed(() => {
  const list = [...models.value]
  if (form.value.model && !list.includes(form.value.model)) list.unshift(form.value.model)
  return list
})

const statusText = computed(() => {
  const s = saved.value
  if (!s.enabled) return '未配置：批量添加时会用本地估算（文件名 + 主色），不影响使用'
  const source = s.source === 'env' ? '.env' : '设置页'
  return `已配置（来源：${source}）：模型 ${s.model}，Key ${s.api_key_masked}`
})

onMounted(load)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await aiApi.getSettings()
    applySaved(res.data)
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

function applySaved(data) {
  saved.value = { ...saved.value, ...data }
  form.value.base_url = data.base_url || ''
  form.value.model = data.model || ''
  form.value.api_key = ''
}

async function test() {
  error.value = ''
  message.value = ''
  testInfo.value = ''
  if (!form.value.base_url.trim()) {
    error.value = '请先填写 Base URL'
    return
  }
  testing.value = true
  try {
    const res = await aiApi.testConnection({
      base_url: form.value.base_url.trim(),
      api_key: form.value.api_key.trim() || undefined,
    })
    models.value = res.data.models || []
    testInfo.value = `连接成功，共 ${models.value.length} 个模型`
    if (!form.value.model || !models.value.includes(form.value.model)) {
      form.value.model = models.value[0] || form.value.model
    }
  } catch (e) {
    error.value = e.message
  } finally {
    testing.value = false
  }
}

async function save() {
  error.value = ''
  message.value = ''
  if (!form.value.base_url.trim()) {
    error.value = '请填写 Base URL'
    return
  }
  if (!form.value.model) {
    error.value = '请先测试连接并选择模型'
    return
  }
  if (!form.value.api_key.trim() && !saved.value.has_api_key) {
    error.value = '请填写 API Key'
    return
  }
  saving.value = true
  try {
    const res = await aiApi.saveSettings({
      base_url: form.value.base_url.trim(),
      api_key: form.value.api_key.trim() || undefined,
      model: form.value.model,
    })
    applySaved(res.data)
    message.value = '已保存'
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

async function reset() {
  if (!window.confirm('确定恢复为 .env 默认配置吗？')) return
  error.value = ''
  message.value = ''
  try {
    const res = await aiApi.resetSettings()
    models.value = []
    testInfo.value = ''
    applySaved(res.data)
    message.value = '已恢复 .env 默认配置'
  } catch (e) {
    error.value = e.message
  }
}
</script>

<template>
  <div class="settings">
    <div class="head">
      <h1>设置</h1>
      <p class="sub">配置 AI 识图（可选），用于添加衣服时自动识别名称与标签</p>
    </div>

    <section class="card">
      <h2>AI 识图</h2>
      <p class="desc">
        兼容 OpenAI 接口格式的多模态模型（如豆包方舟、通义千问兼容模式、DeepSeek、OpenAI 等）。
        不配置也能正常使用，批量添加时会用本地估算（文件名 + 主色）自动填标签。
      </p>

      <p class="status" :class="{ on: saved.enabled }" data-testid="ai-status">{{ statusText }}</p>

      <label>Base URL
        <input v-model="form.base_url" type="url" placeholder="https://api.openai.com/v1" autocomplete="off">
      </label>
      <label>API Key
        <input
          v-model="form.api_key"
          type="password"
          autocomplete="off"
          :placeholder="saved.has_api_key ? `${saved.api_key_masked}（留空不修改）` : '输入 API Key'"
        >
      </label>

      <div class="test-row">
        <button type="button" class="ghost" :disabled="testing || loading" @click="test">
          {{ testing ? '连接中…' : '测试连接并获取模型' }}
        </button>
        <span v-if="testInfo" class="test-ok">{{ testInfo }}</span>
      </div>

      <label v-if="modelOptions.length">模型
        <select v-model="form.model">
          <option v-for="m in modelOptions" :key="m" :value="m">{{ m }}</option>
        </select>
      </label>

      <p v-if="error" class="error">{{ error }}</p>
      <p v-if="message" class="success">{{ message }}</p>

      <div class="actions">
        <button type="button" class="primary" :disabled="saving || loading" @click="save">
          {{ saving ? '保存中…' : '保存设置' }}
        </button>
        <button v-if="saved.source === 'user'" type="button" class="ghost" @click="reset">恢复 .env 默认</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.head { margin-bottom: 24px; }
h1 { font-size: 28px; margin: 0 0 6px; }
.sub { color: var(--muted); font-size: 14px; margin: 0; }
.card {
  background: var(--surface); border: 1px solid var(--line); border-radius: 16px;
  padding: 24px; max-width: 640px;
}
.card h2 { font-size: 18px; margin: 0 0 8px; }
.desc { color: var(--muted); font-size: 13px; line-height: 1.6; margin: 0 0 14px; }
.status {
  font-size: 13px; padding: 10px 12px; border-radius: 10px; margin: 0 0 18px;
  background: var(--bg); border: 1px solid var(--line); color: var(--muted);
}
.status.on { background: #eef6ef; border-color: #cfe6d2; color: #3a6b45; }
label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 14px; }
input, select {
  display: block; width: 100%; margin-top: 6px; padding: 10px 12px;
  border: 1px solid var(--line); border-radius: 9px; font-size: 14px; background: #fff;
  box-sizing: border-box;
}
input:focus, select:focus { outline: none; border-color: var(--brand); }
.test-row { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
.test-ok { font-size: 13px; color: #3a6b45; }
.error { color: #c0392b; font-size: 13px; margin: 0 0 10px; }
.success { color: #3a6b45; font-size: 13px; margin: 0 0 10px; }
.actions { display: flex; gap: 10px; margin-top: 8px; }
button { border: 0; border-radius: 9px; padding: 10px 18px; font-size: 14px; font-weight: 600; }
.primary { background: var(--brand); color: #fff; }
.ghost { background: var(--brand-soft); color: var(--brand); }
button:disabled { opacity: 0.6; }
@media (max-width: 600px) { .card { padding: 18px; } }
</style>