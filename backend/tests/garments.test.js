import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'

describe('衣柜接口', () => {
  let repo, app, token, token2

  beforeEach(async () => {
    repo = createMemoryRepository()
    repo._reset()
    const fakeSave = (file) => `/uploads/test-${file.originalname}`
    app = createApp({ repository: repo, saveImage: fakeSave })
    await request(app).post('/api/auth/register').send({ username: 'u1', email: 'u1@x.com', password: 'pw' })
    await request(app).post('/api/auth/register').send({ username: 'u2', email: 'u2@x.com', password: 'pw' })
    token = (await request(app).post('/api/auth/login').send({ account: 'u1', password: 'pw' })).body.data.token
    token2 = (await request(app).post('/api/auth/login').send({ account: 'u2', password: 'pw' })).body.data.token
  })

  const auth = (t) => (req) => req.set('Authorization', `Bearer ${t}`)

  const createGarment = async (t, overrides = {}) => {
    const req = request(app).post('/api/garments').field('name', overrides.name || '白T恤')
      .field('slot', overrides.slot || 'top').field('color', overrides.color || 'white')
      .field('season', overrides.season || 'summer').field('occasion', overrides.occasion || 'casual')
      .field('layer', overrides.layer || 'regular')
      .attach('image', Buffer.from('img'), { filename: 'a.png', contentType: 'image/png' })
    return auth(t)(req)
  }

  it('创建衣服：返回记录并归属当前用户', async () => {
    const res = await createGarment(token)
    expect(res.status).toBe(201)
    expect(res.body.data.name).toBe('白T恤')
    expect(res.body.data.image_url).toMatch(/^\/uploads\//)
  })

  it('列表：按用户隔离、支持筛选与分页', async () => {
    await createGarment(token, { name: '夏装T', season: 'summer', slot: 'top' })
    await createGarment(token, { name: '冬装外套', season: 'winter', slot: 'top', layer: 'outer' })
    await createGarment(token, { name: '牛仔裤', season: 'all', slot: 'bottom' })
    await createGarment(token2, { name: '别人的衣服' })

    const all = await auth(token)(request(app).get('/api/garments'))
    expect(all.body.data.total).toBe(3)

    const summer = await auth(token)(request(app).get('/api/garments?season=summer'))
    // 'all' 为百搭，任何季节筛选都应包含
    expect(summer.body.data.list.map((g) => g.name).sort()).toEqual(['夏装T', '牛仔裤'].sort())

    const paged = await auth(token)(request(app).get('/api/garments?page=2&pageSize=2'))
    expect(paged.body.data.list.length).toBe(1)
  })

  it('编辑衣服：仅本人可改', async () => {
    const created = await createGarment(token)
    const id = created.body.data.id
    const ok = await auth(token)(request(app).put(`/api/garments/${id}`).field('name', '改名的T恤'))
    expect(ok.body.data.name).toBe('改名的T恤')

    const denied = await auth(token2)(request(app).put(`/api/garments/${id}`).field('name', '篡改'))
    expect(denied.status).toBe(403)
  })

  it('删除衣服：仅本人可删', async () => {
    const created = await createGarment(token)
    const id = created.body.data.id
    const denied = await auth(token2)(request(app).delete(`/api/garments/${id}`))
    expect(denied.status).toBe(403)

    const ok = await auth(token)(request(app).delete(`/api/garments/${id}`))
    expect(ok.status).toBe(200)
    expect((await auth(token)(request(app).get('/api/garments'))).body.data.total).toBe(0)
  })

  it('未登录访问衣柜返回 401', async () => {
    const res = await request(app).get('/api/garments')
    expect(res.status).toBe(401)
  })
})
