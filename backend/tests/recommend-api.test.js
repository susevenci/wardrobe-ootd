import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'

describe('推荐接口', () => {
  let app, token

  beforeEach(async () => {
    const repo = createMemoryRepository()
    repo._reset()
    app = createApp({ repository: repo, saveImage: (f) => `/uploads/${f.originalname}` })
    await request(app).post('/api/auth/register').send({ username: 'u', email: 'u@x.com', password: 'pw' })
    token = (await request(app).post('/api/auth/login').send({ account: 'u', password: 'pw' })).body.data.token

    const mk = async (name, slot, color, season, occasion, layer) =>
      request(app).post('/api/garments').set('Authorization', `Bearer ${token}`)
        .field('name', name).field('slot', slot).field('color', color)
        .field('season', season).field('occasion', occasion).field('layer', layer)
        .attach('image', Buffer.from('img'), { filename: `${name}.png`, contentType: 'image/png' })

    await mk('打底', 'top', 'white', 'winter', 'work', 'base')
    await mk('外套', 'top', 'black', 'winter', 'work', 'outer')
    await mk('裤子', 'bottom', 'black', 'all', 'all', 'regular')
    await mk('鞋', 'shoes', 'black', 'all', 'work', 'na')
  })

  const auth = (r) => r.set('Authorization', `Bearer ${token}`)

  it('生成推荐：返回带衣服信息的搭配数组', async () => {
    const res = await auth(request(app).post('/api/recommendations'))
      .send({ season: 'winter', occasion: 'work', count: 2 })
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.data)).toBe(true)
    expect(res.body.data.length).toBeGreaterThanOrEqual(1)
    const first = res.body.data[0]
    expect(first.items[0]).toHaveProperty('garment_id')
    expect(first.items[0]).toHaveProperty('name')
  })

  it('只推荐匹配季节/场合的衣服', async () => {
    const res = await auth(request(app).post('/api/recommendations'))
      .send({ season: 'winter', occasion: 'work', count: 1 })
    const colors = res.body.data[0].items.map((i) => i.name)
    expect(colors).toContain('打底')
    expect(colors).toContain('外套')
  })

  it('非法 count 返回 400', async () => {
    const res = await auth(request(app).post('/api/recommendations')).send({ count: 99 })
    expect(res.status).toBe(400)
  })

  it('未登录返回 401', async () => {
    const res = await request(app).post('/api/recommendations').send({})
    expect(res.status).toBe(401)
  })
})
