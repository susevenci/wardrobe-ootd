import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'

// API 级端到端：注册登录 → 上传 → 推荐 → 载入搭配板 → 保存 → 查看 → 删除
describe('核心业务闭环 E2E', () => {
  let app, token

  beforeEach(() => {
    const repo = createMemoryRepository()
    repo._reset()
    app = createApp({ repository: repo, saveImage: (f) => `/uploads/${f.originalname}` })
  })

  const auth = (r) => r.set('Authorization', `Bearer ${token}`)
  const add = (name, slot, color, season, occasion, layer) =>
    auth(request(app).post('/api/garments'))
      .field('name', name).field('slot', slot).field('color', color)
      .field('season', season).field('occasion', occasion).field('layer', layer)
      .attach('image', Buffer.from('img'), { filename: `${name}.png`, contentType: 'image/png' })

  it('完整闭环全部跑通', async () => {
    // 1. 注册 + 登录
    await request(app).post('/api/auth/register')
      .send({ username: 'e2e', email: 'e2e@x.com', password: 'pw' })
    const login = await request(app).post('/api/auth/login')
      .send({ account: 'e2e', password: 'pw' })
    token = login.body.data.token
    expect(token).toBeTruthy()

    // 2. 上传多件（含叠穿所需的三层与两层下装）
    const g1 = (await add('打底', 'top', 'white', 'winter', 'work', 'base')).body.data
    const g2 = (await add('毛衣', 'top', 'gray', 'winter', 'work', 'regular')).body.data
    const g3 = (await add('大衣', 'top', 'black', 'winter', 'work', 'outer')).body.data
    const g4 = (await add('长袜', 'bottom', 'white', 'winter', 'work', 'base')).body.data
    const g5 = (await add('半裙', 'bottom', 'black', 'all', 'work', 'regular')).body.data
    const g6 = (await add('皮鞋', 'shoes', 'black', 'all', 'work', 'na')).body.data
    const list = await auth(request(app).get('/api/garments'))
    expect(list.body.data.total).toBe(6)

    // 3. 生成推荐
    const rec = await auth(request(app).post('/api/recommendations'))
      .send({ season: 'winter', occasion: 'work', count: 3 })
    expect(rec.body.data.length).toBeGreaterThanOrEqual(1)
    const recommended = rec.body.data[0].items

    // 4. 把推荐载入搭配板并手动微调（改层序）后保存
    const items = recommended.map((it) => ({ garmentId: it.garment_id, slot: it.slot, sortOrder: it.sort_order }))
    const saved = await auth(request(app).post('/api/outfits')).send({
      name: '冬日通勤', season: 'winter', occasion: 'work', items,
    })
    expect(saved.status).toBe(201)
    const outfitId = saved.body.data.id

    // 5. 查看搭配详情（含层级）
    const detail = await auth(request(app).get(`/api/outfits/${outfitId}`))
    expect(detail.body.data.items.length).toBeGreaterThanOrEqual(1)
    expect(detail.body.data.items[0]).toHaveProperty('name')

    // 6. 编辑搭配（全量替换）
    const updated = await auth(request(app).put(`/api/outfits/${outfitId}`)).send({
      name: '冬日通勤 v2', season: 'winter', occasion: 'work',
      items: [
        { garmentId: g1.id, slot: 'top', sortOrder: 0 },
        { garmentId: g3.id, slot: 'top', sortOrder: 1 },
        { garmentId: g5.id, slot: 'bottom', sortOrder: 0 },
      ],
    })
    expect(updated.body.data.name).toBe('冬日通勤 v2')

    // 7. 删除搭配与衣服
    expect((await auth(request(app).delete(`/api/outfits/${outfitId}`))).status).toBe(200)
    expect((await auth(request(app).delete(`/api/garments/${g1.id}`))).status).toBe(200)
    expect((await auth(request(app).get('/api/garments'))).body.data.total).toBe(5)
  })
})
