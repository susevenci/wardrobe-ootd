<script setup>
import { ref, computed, onMounted } from 'vue'
import { aiApi } from '@/api/ai'
import PageHeader from '@/components/PageHeader.vue'
import BaseIcon from '@/components/BaseIcon.vue'
import vintageIron from '@/assets/illustrations/vintage-iron.svg'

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
  <div>
    <PageHeader
      eyebrow="PREFERENCES"
      title="设置"
      subtitle="配置 AI 识图（可选），用于添加衣服时自动识别名称与标签"
    />

    <div class="settings-grid">
      <!-- 左栏：说明卡 -->
      <section class="card-surface info-card">
        <div class="info-icon"><BaseIcon name="magic-wand" size="26px" /></div>
        <h2>AI 识图（可选）</h2>
        <p class="desc">
          兼容 OpenAI 接口格式的多模态模型（如豆包方舟、通义千问兼容模式、DeepSeek、OpenAI 等）。
          不配置也能正常使用，批量添加时会用本地估算（文件名 + 主色）自动填标签。
        </p>

        <p class="status" :class="{ on: saved.enabled }" data-testid="ai-status">
          <BaseIcon :name="saved.enabled ? 'check' : 'help'" size="16px" />
          <span>{{ statusText }}</span>
        </p>

        <div class="compat">
          <span class="compat-title">兼容模型</span>
          <div class="compat-tags">
            <span class="tag">豆包方舟</span>
            <span class="tag">通义千问</span>
            <span class="tag">DeepSeek</span>
            <span class="tag">OpenAI</span>
          </div>
        </div>

        <div class="info-art" aria-hidden="true">
          <img :src="vintageIron" alt="" />
        </div>
      </section>

      <!-- 右栏：表单卡 -->
      <section class="card-surface form-card">
        <div class="form-card-head">
          <span class="eyebrow">CONNECTION</span>
          <h2>接口配置</h2>
        </div>

        <div class="field">
          <label class="field-label" for="ai-base-url">Base URL</label>
          <div class="field-with-icon">
            <BaseIcon name="link" size="17px" />
            <input
              id="ai-base-url"
              v-model="form.base_url"
              type="url"
              placeholder="https://api.openai.com/v1"
              autocomplete="off"
            />
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="ai-api-key">API Key</label>
          <div class="field-with-icon">
            <BaseIcon name="lock" size="17px" />
            <input
              id="ai-api-key"
              v-model="form.api_key"
              type="password"
              autocomplete="off"
              :placeholder="saved.has_api_key ? `${saved.api_key_masked}（留空不修改）` : '输入 API Key'"
            />
          </div>
        </div>

        <div class="test-row">
          <button type="button" class="btn btn-ghost" :disabled="testing || loading" @click="test">
            <BaseIcon :name="testing ? 'refresh' : 'link'" size="16px" :class="{ spin: testing }" />
            <span>{{ testing ? '连接中…' : '测试连接并获取模型' }}</span>
          </button>
          <span v-if="testInfo" class="test-ok">
            <BaseIcon name="check" size="15px" />
            <span>{{ testInfo }}</span>
          </span>
        </div>

        <div v-if="modelOptions.length" class="field">
          <label class="field-label" for="ai-model">模型</label>
          <div class="field-with-icon">
            <BaseIcon name="magic-wand" size="17px" />
            <select id="ai-model" v-model="form.model">
              <option v-for="m in modelOptions" :key="m" :value="m">{{ m }}</option>
            </select>
          </div>
        </div>

        <p v-if="error" class="notice is-error">
          <BaseIcon name="warning" size="16px" />
          <span>{{ error }}</span>
        </p>
        <p v-if="message" class="notice is-success">
          <BaseIcon name="check" size="16px" />
          <span>{{ message }}</span>
        </p>

        <div class="actions">
          <button type="button" class="btn" :disabled="saving || loading" @click="save">
            <BaseIcon :name="saving ? 'refresh' : 'save'" size="16px" :class="{ spin: saving }" />
            <span>{{ saving ? '保存中…' : '保存设置' }}</span>
          </button>
          <button
            v-if="saved.source === 'user'"
            type="button"
            class="btn btn-ghost"
            @click="reset"
          >
            <BaseIcon name="refresh" size="16px" />
            <span>恢复 .env 默认</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.settings-grid {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  gap: 24px;
  max-width: 1040px;
  align-items: start;
}

.info-card,
.form-card {
  padding: 28px;
}

.info-icon {
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: 18px;
  background: var(--brand-soft);
  color: var(--brand);
  margin-bottom: 18px;
}

.info-card h2,
.form-card-head h2 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 22px;
}

.desc {
  margin: 12px 0 18px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--muted);
}

.status {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  margin: 0 0 22px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
}

.status.on {
  background: var(--olive-soft);
  border-color: rgba(95, 102, 72, 0.28);
  color: var(--olive);
}

.compat-title {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--muted);
}

.compat-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.info-art {
  display: grid;
  place-items: center;
  margin-top: 24px;
  padding: 12px;
  border-top: 1px dashed var(--line-strong);
}

.info-art img {
  width: 150px;
  height: auto;
  opacity: 0.9;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-card-head {
  padding-bottom: 14px;
  border-bottom: 1px dashed var(--line-strong);
}

.form-card-head .eyebrow {
  display: inline-block;
  margin-bottom: 4px;
  font-family: var(--font-latin);
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.test-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: -4px;
}

.test-ok {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: var(--success);
}

.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
}

@media (max-width: 900px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>