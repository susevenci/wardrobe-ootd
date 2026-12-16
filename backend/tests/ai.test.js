import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'
import { config } from '../src/config.js'

const okJson = (data, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => data })

describe('AI 设置与识图接口', () => {
  let repo, app, token, mockFetch

  const auth = (req) => req.set('Authorization', `Bearer ${token}`)

  beforeEach(async () => {
    repo = createMemoryRepository()
    repo._reset()
    config.ai = { baseUrl: '', apiKey: '', model: '' }
    mockFetch = vi.fn()
    app = createApp({
      repository: repo,
      saveImage: (file) => `/uploads/${file.originalname}`,
      aiFetch: mockFetch,
    })
    await request(app).post('/api/auth/register').send({ username: 'u1', email: 'u1@x.com', password: 'pw' })
    token = (await request(app).post('/api/auth/login').send({ account: 'u1', password: 'pw' })).body.data.token
  })

  afterEach(() => {
    config.ai = { baseUrl: process.env.AI_BASE_URL || '', apiKey: process.env.AI_API_KEY || '', model: process.env.AI_MODEL || '' }
  })

  const saveSettings = (overrides = {}) =>
    auth(request(app).put('/api/ai/settings')).send({
      base_url: 'https://api.example.com/v1/',
      api_key: 'sk-test-1234',
      model: 'vision-1',
      ...overrides,
    })

  it('初始 GET /api/ai/settings 返回未配置', async () => {
    const res = await auth(request(app).get('/api/ai/settings'))
    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({
      enabled: false,
      source: 'none',
      has_api_key: false,
      base_url: '',
      model: '',
    })
  })

  it('PUT 保存设置：返回掩码 Key 不含明文，GET 仍可读到', async () => {
    const res = await saveSettings()
    expect(res.status).toBe(200)
    expect(res.body.data.enabled).toBe(true)
    expect(res.body.data.source).toBe('user')
    expect(res.body.data.base_url).toBe('https://api.example.com/v1')
    expect(res.body.data.model).toBe('vision-1')
    expect(res.body.data.has_api_key).toBe(true)
    expect(res.body.data.api_key_masked).toBe('••••1234')
    expect(res.body.data.api_key).toBeUndefined()

    const again = await auth(request(app).get('/api/ai/settings'))
    expect(again.body.data.enabled).toBe(true)
    expect(again.body.data.api_key_masked).toBe('••••1234')
    expect(JSON.stringify(again.body)).not.toContain('sk-test-1234')
  })

  it('PUT 留空 api_key 时沿用已保存的 Key', async () => {
    await saveSettings()
    const res = await saveSettings({ api_key: '', model: 'vision-2' })
    expect(res.status).toBe(200)
    expect(res.body.data.model).toBe('vision-2')
    expect(res.body.data.enabled).toBe(true)

    mockFetch.mockReturnValue(okJson({ data: [{ id: 'vision-2' }] }))
    const tested = await auth(request(app).post('/api/ai/test')).send({})
    expect(tested.status).toBe(200)
    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer sk-test-1234')
  })

  it('PUT 非法 base_url 或空 model 返回 400', async () => {
    const badUrl = await saveSettings({ base_url: 'ftp://example.com' })
    expect(badUrl.status).toBe(400)
    const noModel = await saveSettings({ model: '  ' })
    expect(noModel.status).toBe(400)
    const noKey = await saveSettings({ api_key: '' })
    expect(noKey.status).toBe(400)
    expect(noKey.body.message).toContain('API Key')
  })

  it('DELETE 恢复为未配置', async () => {
    await saveSettings()
    const del = await auth(request(app).delete('/api/ai/settings'))
    expect(del.status).toBe(200)
    expect(del.body.data.enabled).toBe(false)
    expect(del.body.data.source).toBe('none')
    const res = await auth(request(app).get('/api/ai/settings'))
    expect(res.body.data.enabled).toBe(false)
  })

  it('.env 配置可作为默认来源', async () => {
    config.ai = { baseUrl: 'https://env.example.com/v1', apiKey: 'env-key-abcd', model: 'env-vision' }
    const res = await auth(request(app).get('/api/ai/settings'))
    expect(res.body.data).toMatchObject({
      enabled: true,
      source: 'env',
      base_url: 'https://env.example.com/v1',
      model: 'env-vision',
      has_api_key: true,
    })
    expect(res.body.data.api_key_masked).toBe('••••abcd')
  })

  it('POST /api/ai/test 成功拉取模型列表：去重排序', async () => {
    mockFetch.mockReturnValue(okJson({ data: [{ id: 'm2' }, { id: 'm1' }, { id: 'm2' }] }))
    const res = await auth(request(app).post('/api/ai/test')).send({
      base_url: 'https://api.example.com/v1/',
      api_key: 'sk-abc',
    })
    expect(res.status).toBe(200)
    expect(res.body.data).toEqual({ ok: true, models: ['m1', 'm2'] })
    const [url, options] = mockFetch.mock.calls[0]
    expect(url).toBe('https://api.example.com/v1/models')
    expect(options.method).toBe('GET')
    expect(options.headers.Authorization).toBe('Bearer sk-abc')
  })

  it('POST /api/ai/test 401 与 404 给出可读原因', async () => {
    mockFetch.mockReturnValue(okJson({}, 401))
    const r401 = await auth(request(app).post('/api/ai/test')).send({ base_url: 'https://a.com/v1', api_key: 'k' })
    expect(r401.status).toBe(400)
    expect(r401.body.message).toContain('API Key 无效')

    mockFetch.mockReturnValue(okJson({}, 404))
    const r404 = await auth(request(app).post('/api/ai/test')).send({ base_url: 'https://a.com/v1', api_key: 'k' })
    expect(r404.status).toBe(400)
    expect(r404.body.message).toContain('地址不对')
  })

  it('POST /api/ai/test 超时给出连接超时', async () => {
    mockFetch.mockRejectedValue(Object.assign(new Error('aborted'), { name: 'TimeoutError' }))
    const res = await auth(request(app).post('/api/ai/test')).send({ base_url: 'https://a.com/v1', api_key: 'k' })
    expect(res.status).toBe(400)
    expect(res.body.message).toContain('连接超时')
  })

  it('POST /api/ai/recognize 未配置返回 400', async () => {
    const res = await auth(request(app).post('/api/ai/recognize'))
      .attach('image', Buffer.from('img'), { filename: 'a.png', contentType: 'image/png' })
    expect(res.status).toBe(400)
    expect(res.body.message).toContain('未配置')
  })

  it('POST /api/ai/recognize 解析代码块包裹的 JSON 并校验字段', async () => {
    await saveSettings()
    mockFetch.mockReturnValue(okJson({
      choices: [{
        message: {
          content: '```json\n{"name":"黑色外套","slot":"top","color":"black","season":"winter","occasion":"casual","layer":"outer"}\n```',
        },
      }],
    }))
    const res = await auth(request(app).post('/api/ai/recognize'))
      .attach('image', Buffer.from('img'), { filename: 'a.png', contentType: 'image/png' })

    expect(res.status).toBe(200)
    expect(res.body.data).toEqual({
      name: '黑色外套', slot: 'top', color: 'black', season: 'winter', occasion: 'casual', layer: 'outer',
    })
    const [url, options] = mockFetch.mock.calls[0]
    expect(url).toBe('https://api.example.com/v1/chat/completions')
    expect(options.method).toBe('POST')
    expect(options.headers.Authorization).toBe('Bearer sk-test-1234')
    const body = JSON.parse(options.body)
    expect(body.model).toBe('vision-1')
    const userContent = body.messages[1].content
    const imagePart = userContent.find((p) => p.type === 'image_url')
    expect(imagePart.image_url.url).toMatch(/^data:image\/png;base64,/)
  })

  it('POST /api/ai/recognize 非法字段回退默认值', async () => {
    await saveSettings()
    mockFetch.mockReturnValue(okJson({
      choices: [{
        message: {
          content: JSON.stringify({ name: '  很长的名字'.repeat(10), slot: 'hat', color: 123, season: 'monsoon', occasion: 'x', layer: 'y' }),
        },
      }],
    }))
    const res = await auth(request(app).post('/api/ai/recognize'))
      .attach('image', Buffer.from('img'), { filename: 'a.png', contentType: 'image/png' })
    expect(res.status).toBe(200)
    expect(res.body.data.slot).toBe('top')
    expect(res.body.data.color).toBe('other')
    expect(res.body.data.season).toBe('all')
    expect(res.body.data.occasion).toBe('all')
    expect(res.body.data.layer).toBe('na')
    expect(res.body.data.name.length).toBeLessThanOrEqual(30)
  })

  it('POST /api/ai/recognize 上游返回非 JSON 内容返回 502', async () => {
    await saveSettings()
    mockFetch.mockReturnValue(okJson({ choices: [{ message: { content: '这件衣服很好看' } }] }))
    const res = await auth(request(app).post('/api/ai/recognize'))
      .attach('image', Buffer.from('img'), { filename: 'a.png', contentType: 'image/png' })
    expect(res.status).toBe(502)
    expect(res.body.message).toContain('AI 识别失败')
  })

  it('未登录访问 AI 接口返回 401', async () => {
    const res = await request(app).get('/api/ai/settings')
    expect(res.status).toBe(401)
  })
})