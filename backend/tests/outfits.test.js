import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'

describe('搭配接口', () => {
  let repo, app, token, token2, g1, g2, g3, g4

  beforeEach(async () => {
    repo = createMemoryRepository()
    repo._reset()
    app = createApp({ repository: repo, saveImage: (f) => `/uploads/${f.originalname}` })
    await request(app).post('/api/auth/register').send({ username: 'u1', email: 'u1@x.com', password: 'pw' })
    await request(app).post('/api/auth/register').send({ username: 'u2', email: 'u2@x.com', password: 'pw' })
    token = (await request(app).post('/api/auth/login').send({ account: 'u1', password: 'pw' })).body.data.token
    token2 = (await request(app).post('/api/auth/login').send({ account: 'u2', password: 'pw' })).body.data.token
    const mk = async (name, slot, layer) =>
      (await request(app).post('/api/garments').set('Authorization', `Bearer ${token}`)
        .field('name', name).field('slot', slot).field('layer', layer)
        .field('season', 'all').field('occasion', 'all')
        .attach('image', Buffer.from('img'), { filename: `${name}.png`, contentType: 'image/png' })).body.data
    g1 = await mk('打底', 'top', 'base')
    g2 = await mk('毛衣', 'top', 'regular')
    g3 = await mk('裙子', 'bottom', 'regular')
    g4 = await mk('长袜', 'bottom', 'base')
  })

  const auth = (t) => (r) => r.set('Authorization', `Bearer ${t}`)

  const save = (t, items, name = '冬季通勤') =>
    auth(t)(request(app).post('/api/outfits').send({
      name, season: 'winter', occasion: 'work',
      items: items.map((item) => ({
        garmentId: item.garmentId, slot: item.slot, sortOrder: item.sortOrder,
        ...('layout' in item ? { layout: item.layout } : {}),
      })),
    }))

  it('保存叠穿搭配：同部位多层按 sort_order 记录', async () => {
    const res = await save(token, [
      { garmentId: g1.id, slot: 'top', sortOrder: 0 },
      { garmentId: g2.id, slot: 'top', sortOrder: 1 },
      { garmentId: g4.id, slot: 'bottom', sortOrder: 0 },
      { garmentId: g3.id, slot: 'bottom', sortOrder: 1 },
    ])
    expect(res.status).toBe(201)
    expect(res.body.data.items.length).toBe(4)

    const detail = await auth(token)(request(app).get(`/api/outfits/${res.body.data.id}`))
    // top 在前、bottom 在后；组内按 sort_order 升序（底层→外层，数值大者覆盖在外）
    expect(detail.body.data.items.map((i) => i.garment_id)).toEqual([g1.id, g2.id, g4.id, g3.id])
    expect(detail.body.data.items.map((i) => i.slot)).toEqual(['top', 'top', 'bottom', 'bottom'])
  })

  it('详情含衣服信息（名称等）', async () => {
    const saved = await save(token, [{ garmentId: g2.id, slot: 'top', sortOrder: 0 }])
    const detail = await auth(token)(request(app).get(`/api/outfits/${saved.body.data.id}`))
    expect(detail.body.data.items[0].name).toBe('毛衣')
  })

  it('保存时拒绝他人衣服（归属校验）', async () => {
    // g1 属于 u1，用 u2 的身份引用应 403
    const res = await save(token2, [{ garmentId: g1.id, slot: 'top', sortOrder: 0 }])
    expect(res.status).toBe(403)
  })

  it('编辑搭配：全量替换 items', async () => {
    const saved = await save(token, [
      { garmentId: g1.id, slot: 'top', sortOrder: 0 },
      { garmentId: g2.id, slot: 'top', sortOrder: 1 },
    ])
    const id = saved.body.data.id
    const updated = await auth(token)(request(app).put(`/api/outfits/${id}`).send({
      name: '改名', season: 'winter', occasion: 'work',
      items: [{ garmentId: g3.id, slot: 'bottom', sortOrder: 0 }],
    }))
    expect(updated.status).toBe(200)
    const detail = await auth(token)(request(app).get(`/api/outfits/${id}`))
    expect(detail.body.data.items.length).toBe(1)
    expect(detail.body.data.items[0].garment_id).toBe(g3.id)
  })

  it('列表按用户隔离；删除搭配级联清理 items', async () => {
    const saved = await save(token, [{ garmentId: g1.id, slot: 'top', sortOrder: 0 }])
    const id = saved.body.data.id
    const otherList = await auth(token2)(request(app).get('/api/outfits'))
    expect(otherList.body.data.total).toBe(0)

    const del = await auth(token)(request(app).delete(`/api/outfits/${id}`))
    expect(del.status).toBe(200)
    const detail = await auth(token)(request(app).get(`/api/outfits/${id}`))
    expect(detail.status).toBe(404)
  })

  it('删除衣服时从搭配中移除该项', async () => {
    const saved = await save(token, [
      { garmentId: g1.id, slot: 'top', sortOrder: 0 },
      { garmentId: g2.id, slot: 'top', sortOrder: 1 },
    ])
    const id = saved.body.data.id
    await auth(token)(request(app).delete(`/api/garments/${g1.id}`))
    const detail = await auth(token)(request(app).get(`/api/outfits/${id}`))
    expect(detail.body.data.items.map((i) => i.garment_id)).toEqual([g2.id])
  })

  it('未登录访问搭配返回 401', async () => {
    const res = await request(app).get('/api/outfits')
    expect(res.status).toBe(401)
  })

  it('保存搭配带 layout 并原样返回；未传 layout 时返回 null', async () => {
    const res = await auth(token)(request(app).post('/api/outfits').send({
      name: '带布局', season: 'all', occasion: 'all',
      items: [
        { garmentId: g1.id, slot: 'top', sortOrder: 0, layout: { x: 300, y: 280, scale: 0.8, flipH: true } },
        { garmentId: g2.id, slot: 'top', sortOrder: 1 },
      ],
    }))
    expect(res.status).toBe(201)
    const items = res.body.data.items
    expect(items[0].layout).toEqual({ x: 300, y: 280, scale: 0.8, flipH: true })
    expect(items[1].layout).toBeNull()
    const detail = await auth(token)(request(app).get(`/api/outfits/${res.body.data.id}`))
    expect(detail.body.data.items[0].layout).toEqual({ x: 300, y: 280, scale: 0.8, flipH: true })
  })

  it('编辑搭配可覆盖与清空 layout', async () => {
    const saved = await save(token, [{ garmentId: g1.id, slot: 'top', sortOrder: 0 }])
    const id = saved.body.data.id
    const put = (layout) => auth(token)(request(app).put(`/api/outfits/${id}`).send({
      name: '改', season: 'all', occasion: 'all',
      items: [{ garmentId: g1.id, slot: 'top', sortOrder: 0, layout }],
    }))
    const withLayout = await put({ x: 400, y: 300, scale: 1.2, flipH: false })
    expect(withLayout.body.data.items[0].layout).toEqual({ x: 400, y: 300, scale: 1.2, flipH: false })
    const cleared = await put(null)
    expect(cleared.body.data.items[0].layout).toBeNull()
  })

  it('非法 layout 返回 400', async () => {
    for (const layout of [
      { x: 800, y: 290, scale: 1, flipH: false },
      { x: 375, y: 290, scale: 0.1, flipH: false },
      { x: '375', y: 290, scale: 1, flipH: false },
      { x: 375, y: 290, scale: 1, flipH: 'yes' },
      'bad',
    ]) {
      const res = await save(token, [{ garmentId: g1.id, slot: 'top', sortOrder: 0, layout }])
      expect(res.status).toBe(400)
    }
  })
})
