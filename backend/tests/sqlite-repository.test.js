import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { createSqliteRepository } from '../src/repositories/sqlite.js'

const require = createRequire(import.meta.url)

describe('SQLite 仓储', () => {
  let dir
  let dbPath
  let repo

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wardrobe-sqlite-'))
    dbPath = path.join(dir, 'test.db')
    repo = createSqliteRepository(dbPath)
  })

  afterEach(() => {
    try {
      repo?.close?.()
    } catch {
      // 已关闭则忽略
    }
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it('用户：创建后可按用户名/邮箱/id/账号查到', async () => {
    const created = await repo.createUser({
      username: 'alice',
      email: 'alice@example.com',
      password_hash: 'hash',
    })
    expect(typeof created.id).toBe('number')

    expect((await repo.findUserByUsername('alice')).email).toBe('alice@example.com')
    expect((await repo.findUserByEmail('alice@example.com')).username).toBe('alice')
    expect((await repo.findUserById(created.id)).username).toBe('alice')
    expect((await repo.findUserByAccount('alice')).id).toBe(created.id)
    expect((await repo.findUserByAccount('alice@example.com')).id).toBe(created.id)
    expect(await repo.findUserByUsername('nobody')).toBeNull()
  })

  it('衣物：CRUD + 筛选分页语义与 memory 一致', async () => {
    const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
    const other = await repo.createUser({ username: 'u2', email: 'u2@x.com', password_hash: 'h' })

    const g1 = await repo.createGarment({
      user_id: user.id, name: '夏天T恤', image_url: '/uploads/a.png',
      slot: 'top', color: 'white', season: 'summer', occasion: 'casual', layer: 'regular',
    })
    const g2 = await repo.createGarment({
      user_id: user.id, name: 'Winter Coat', image_url: '/uploads/b.png',
      slot: 'top', color: 'black', season: 'winter', occasion: 'work', layer: 'outer',
    })
    const g3 = await repo.createGarment({
      user_id: user.id, name: '牛仔裤', image_url: '/uploads/c.png',
      slot: 'bottom', color: 'blue', season: 'all', occasion: 'all', layer: 'regular',
    })
    await repo.createGarment({
      user_id: other.id, name: '别人的衣服', image_url: '/uploads/d.png',
      slot: 'top', color: 'red', season: 'all', occasion: 'all', layer: 'na',
    })

    expect((await repo.findGarment(g1.id)).name).toBe('夏天T恤')
    const updated = await repo.updateGarment(g2.id, user.id, { name: '冬季大衣', color: 'gray' })
    expect(updated.name).toBe('冬季大衣')
    expect(updated.color).toBe('gray')
    expect(await repo.updateGarment(g2.id, other.id, { name: '篡改' })).toBeNull()

    const all = await repo.listGarments({ userId: user.id, offset: 0, limit: 10 })
    expect(all.total).toBe(3)
    expect(all.rows.map((r) => r.id)).toEqual([g3.id, g2.id, g1.id])

    const summer = await repo.listGarments({ userId: user.id, season: 'summer', offset: 0, limit: 10 })
    expect(summer.rows.map((r) => r.name).sort()).toEqual(['夏天T恤', '牛仔裤'].sort())

    const bySlot = await repo.listGarments({ userId: user.id, slot: 'bottom', offset: 0, limit: 10 })
    expect(bySlot.total).toBe(1)
    expect(bySlot.rows[0].name).toBe('牛仔裤')

    const paged = await repo.listGarments({ userId: user.id, offset: 2, limit: 1 })
    expect(paged.total).toBe(3)
    expect(paged.rows).toHaveLength(1)
    expect(paged.rows[0].id).toBe(g1.id)

    const keyword = await repo.listGarments({ userId: user.id, keyword: '大衣', offset: 0, limit: 10 })
    expect(keyword.rows).toHaveLength(1)
    expect(keyword.rows[0].name).toBe('冬季大衣')

    expect(await repo.deleteGarment(g1.id, other.id)).toBe(0)
    expect(await repo.deleteGarment(g1.id, user.id)).toBe(1)
    expect(await repo.findGarment(g1.id)).toBeNull()
    expect((await repo.listGarments({ userId: user.id, offset: 0, limit: 10 })).total).toBe(2)
  })

  it('删除衣物会级联删除搭配项', async () => {
    const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
    const g = await repo.createGarment({
      user_id: user.id, name: '上衣', image_url: '/uploads/a.png',
      slot: 'top', color: 'white', season: 'all', occasion: 'all', layer: 'na',
    })
    const outfit = await repo.createOutfit({ userId: user.id, name: '搭配一', season: 'all', occasion: 'all' })
    await repo.replaceItems(outfit.id, [{ garment_id: g.id, slot: 'top', sort_order: 0 }])
    expect(await repo.listItems(outfit.id)).toHaveLength(1)

    await repo.deleteGarment(g.id, user.id)
    expect(await repo.listItems(outfit.id)).toEqual([])
  })

  it('搭配：层级排序按 top/bottom/shoes/accessory 再 sort_order', async () => {
    const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
    const mk = (name, slot) => repo.createGarment({
      user_id: user.id, name, image_url: `/uploads/${name}.png`, slot, color: 'black', season: 'all', occasion: 'all', layer: 'na',
    })
    const top1 = await mk('内搭', 'top')
    const top2 = await mk('外套', 'top')
    const shoes = await mk('鞋', 'shoes')
    const bottom = await mk('裤', 'bottom')

    const outfit = await repo.createOutfit({ userId: user.id, name: '冬日', season: 'winter', occasion: 'casual' })
    await repo.replaceItems(outfit.id, [
      { garment_id: shoes.id, slot: 'shoes', sort_order: 0 },
      { garment_id: top2.id, slot: 'top', sort_order: 1 },
      { garment_id: bottom.id, slot: 'bottom', sort_order: 0 },
      { garment_id: top1.id, slot: 'top', sort_order: 0 },
    ])
    const items = await repo.listItems(outfit.id)
    expect(items.map((it) => it.garment_id)).toEqual([top1.id, top2.id, bottom.id, shoes.id])
    expect(items.map((it) => it.slot)).toEqual(['top', 'top', 'bottom', 'shoes'])

    await repo.replaceItems(outfit.id, [{ garment_id: bottom.id, slot: 'bottom', sort_order: 0 }])
    expect(await repo.listItems(outfit.id)).toHaveLength(1)

    const listed = await repo.listOutfits({ userId: user.id, offset: 0, limit: 10 })
    expect(listed.total).toBe(1)
    expect(listed.rows[0].name).toBe('冬日')
    const patched = await repo.updateOutfit(outfit.id, user.id, { name: '改名', season: 'all' })
    expect(patched.name).toBe('改名')

    expect(await repo.deleteOutfit(outfit.id, user.id)).toBe(1)
    expect(await repo.findOutfit(outfit.id)).toBeNull()
    expect(await repo.listItems(outfit.id)).toEqual([])
  })

  it('持久化：关闭后重新打开同一个文件，用户与衣物仍在', async () => {
    const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
    const g = await repo.createGarment({
      user_id: user.id, name: '白衬衫', image_url: '/uploads/a.png',
      slot: 'top', color: 'white', season: 'all', occasion: 'all', layer: 'regular',
    })
    repo.close()
    repo = null

    const reopened = createSqliteRepository(dbPath)
    repo = reopened
    expect((await reopened.findUserById(user.id)).username).toBe('u1')
    expect((await reopened.findGarment(g.id)).name).toBe('白衬衫')
  })

  it('重复打开同一数据库不会因建表报错', async () => {
    repo.close()
    repo = null
    const r1 = createSqliteRepository(dbPath)
    const r2 = createSqliteRepository(dbPath)
    expect(await r1.listGarments({ userId: 1, offset: 0, limit: 10 })).toEqual({ rows: [], total: 0 })
    r1.close()
    r2.close()
  })

  it('搭配项持久化 layout_json 并随列表返回', async () => {
    const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
    const g = await repo.createGarment({ user_id: user.id, name: '衣', image_url: '/uploads/a.png', slot: 'top', color: 'black', season: 'all', occasion: 'all', layer: 'na' })
    const outfit = await repo.createOutfit({ userId: user.id, name: 'o', season: 'all', occasion: 'all' })
    const layout = JSON.stringify({ x: 320, y: 290, scale: 0.8, flipH: true })
    await repo.replaceItems(outfit.id, [{ garment_id: g.id, slot: 'top', sort_order: 0, layout_json: layout }])
    const items = await repo.listItems(outfit.id)
    expect(items[0].layout_json).toBe(layout)
  })

  it('旧 schema 数据库打开时自动补 layout_json 列且旧数据可读', async () => {
    const { DatabaseSync } = require('node:sqlite')
    const legacyPath = path.join(dir, 'legacy.db')
    const raw = new DatabaseSync(legacyPath)
    raw.exec(`CREATE TABLE outfit_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT, outfit_id INTEGER NOT NULL, garment_id INTEGER NOT NULL,
      slot TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0)`)
    raw.exec(`INSERT INTO outfit_items (outfit_id, garment_id, slot, sort_order) VALUES (1, 1, 'top', 0)`)
    raw.close()
    repo.close()
    repo = createSqliteRepository(legacyPath)
    const cols = await repo.listItems(1)
    expect(cols[0].layout_json).toBeNull()
    repo.close()
    const check = new DatabaseSync(legacyPath)
    expect(check.prepare('PRAGMA table_info(outfit_items)').all().some((c) => c.name === 'layout_json')).toBe(true)
    check.close()
    repo = createSqliteRepository(dbPath)
  })
})