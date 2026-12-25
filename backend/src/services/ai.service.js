import { config } from '../config.js'
import { AppError, badRequest } from '../middlewares/error.js'

const SLOTS = ['top', 'bottom', 'shoes', 'accessory']
const COLORS = ['white', 'black', 'gray', 'blue', 'beige', 'red', 'green', 'pink', 'brown', 'other']
const SEASONS = ['spring', 'summer', 'autumn', 'winter', 'all']
const OCCASIONS = ['casual', 'work', 'date', 'party', 'sport', 'all']
const LAYERS = ['base', 'regular', 'outer', 'na']

const PROMPT = [
  '你是服装标签识别助手。看图片里这一件衣物，只输出一个 JSON 对象，不要输出任何解释或代码块标记。',
  'JSON 格式：',
  '{"name":"简短中文名称","slot":"top|bottom|shoes|accessory","color":"white|black|gray|blue|beige|red|green|pink|brown|other","season":"spring|summer|autumn|winter|all","occasion":"casual|work|date|party|sport|all","layer":"base|regular|outer|na"}',
  '含义：slot 部位（上装/下装/鞋履/配饰）；color 主色；season 适用季节（百搭用 all）；occasion 场合（通用用 all）；layer 层级（内搭 base、常规 regular、外套 outer、不适用 na）。',
  'name 用 2~12 个字，例如「黑色毛领外套」。'
].join('\n')

export function maskKey(key) {
  if (!key) return ''
  return key.length <= 4 ? '••••' : `••••${key.slice(-4)}`
}

const normalizeBaseUrl = (url) => String(url || '').trim().replace(/\/+$/, '')

function assertBaseUrl(url) {
  if (!/^https?:\/\/[^\s/]+/i.test(url)) {
    throw badRequest('Base URL 需要以 http:// 或 https:// 开头')
  }
}

function parseJsonBlock(text) {
  const trimmed = String(text || '').trim()
  const candidates = [trimmed]
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start !== -1 && end > start) candidates.push(trimmed.slice(start, end + 1))
  for (const c of candidates) {
    try {
      const v = JSON.parse(c)
      if (v && typeof v === 'object' && !Array.isArray(v)) return v
    } catch {
      // 尝试下一个候选
    }
  }
  return null
}

export function createAiService(repo, { env, fetchImpl = (...args) => fetch(...args) } = {}) {
  const envConfig = () => env || config.ai || { baseUrl: '', apiKey: '', model: '' }

  async function resolveConfig(userId) {
    const row = await repo.getAiSetting(userId)
    if (row && row.base_url && row.api_key && row.model) {
      return { source: 'user', base_url: normalizeBaseUrl(row.base_url), api_key: row.api_key, model: row.model }
    }
    const e = envConfig()
    if (e.baseUrl && e.apiKey && e.model) {
      return { source: 'env', base_url: normalizeBaseUrl(e.baseUrl), api_key: e.apiKey, model: e.model }
    }
    return { source: 'none', base_url: '', api_key: '', model: '' }
  }

  const publicSettings = (cfg) => ({
    enabled: cfg.source !== 'none',
    source: cfg.source,
    base_url: cfg.base_url,
    model: cfg.model,
    has_api_key: Boolean(cfg.api_key),
    api_key_masked: maskKey(cfg.api_key)
  })

  return {
    async getSettings(userId) {
      return publicSettings(await resolveConfig(userId))
    },

    async saveSettings(userId, body = {}) {
      const base_url = normalizeBaseUrl(body.base_url)
      assertBaseUrl(base_url)
      const model = String(body.model || '').trim()
      if (!model) throw badRequest('请选择模型')
      const existing = await repo.getAiSetting(userId)
      const api_key = String(body.api_key || '').trim() || existing?.api_key || envConfig().apiKey || ''
      if (!api_key) throw badRequest('缺少 API Key')
      await repo.saveAiSetting(userId, { base_url, api_key, model })
      return publicSettings(await resolveConfig(userId))
    },

    async resetSettings(userId) {
      const row = await repo.getAiSetting(userId)
      if (row) await repo.deleteAiSetting(userId)
      return publicSettings(await resolveConfig(userId))
    },

    async testConnection(userId, body = {}) {
      const saved = await resolveConfig(userId)
      const base_url = normalizeBaseUrl(body.base_url || saved.base_url)
      const api_key = String(body.api_key || '').trim() || saved.api_key
      if (!base_url) throw badRequest('请填写 Base URL')
      assertBaseUrl(base_url)
      if (!api_key) throw badRequest('请填写 API Key')

      let res
      try {
        res = await fetchImpl(`${base_url}/models`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${api_key}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(10000)
        })
      } catch (err) {
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          throw badRequest('连接超时，请检查 Base URL 或网络')
        }
        throw badRequest(`连接失败：${err?.message || '网络错误'}`)
      }
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) throw badRequest(`API Key 无效（${res.status}）`)
        if (res.status === 404) throw badRequest('地址不对，找不到 /models（404）')
        throw badRequest(`连接失败（${res.status}）`)
      }
      let json
      try {
        json = await res.json()
      } catch {
        throw badRequest('返回内容不是合法 JSON')
      }
      const raw = Array.isArray(json)
        ? json
        : (Array.isArray(json?.data) ? json.data : (Array.isArray(json?.models) ? json.models : []))
      const models = [...new Set(
        raw
          .map((m) => (typeof m === 'string' ? m : m?.id || m?.name))
          .filter((s) => typeof s === 'string' && s.trim())
      )]
        .sort((a, b) => a.localeCompare(b))
        .slice(0, 200)
      return { ok: true, models }
    },

    async recognize(userId, file) {
      if (!file) throw badRequest('缺少图片')
      const cfg = await resolveConfig(userId)
      if (cfg.source === 'none') throw badRequest('未配置 AI 识图，请先到设置页配置')

      const dataUrl = `data:${file.mimetype || 'image/jpeg'};base64,${file.buffer.toString('base64')}`
      let res
      try {
        res = await fetchImpl(`${cfg.base_url}/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.api_key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: cfg.model,
            temperature: 0.2,
            messages: [
              { role: 'system', content: PROMPT },
              {
                role: 'user',
                content: [
                  { type: 'text', text: '识别这件衣服的标签' },
                  { type: 'image_url', image_url: { url: dataUrl } }
                ]
              }
            ]
          }),
          signal: AbortSignal.timeout(30000)
        })
      } catch (err) {
        const reason = err?.name === 'TimeoutError' || err?.name === 'AbortError'
          ? '请求超时'
          : (err?.message || '网络错误')
        throw new AppError(502, `AI 识别失败：${reason}`, 502)
      }
      if (!res.ok) throw new AppError(502, `AI 识别失败：上游返回 ${res.status}`, 502)

      let json
      try {
        json = await res.json()
      } catch {
        throw new AppError(502, 'AI 识别失败：上游返回内容不是 JSON', 502)
      }
      const contentRaw = json?.choices?.[0]?.message?.content
      const content = Array.isArray(contentRaw)
        ? contentRaw.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('')
        : String(contentRaw || '')
      const parsed = parseJsonBlock(content)
      if (!parsed) throw new AppError(502, 'AI 识别失败：返回内容无法解析', 502)

      const pick = (value, list, fallback) => (list.includes(value) ? value : fallback)
      return {
        name: String(parsed.name || '').trim().slice(0, 30),
        slot: pick(parsed.slot, SLOTS, 'top'),
        color: pick(parsed.color, COLORS, 'other'),
        season: pick(parsed.season, SEASONS, 'all'),
        occasion: pick(parsed.occasion, OCCASIONS, 'all'),
        layer: pick(parsed.layer, LAYERS, 'na')
      }
    }
  }
}