import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import createApp from '../src/app.js'
import { createMemoryRepository } from '../src/repositories/memory.js'

describe('认证接口', () => {
  let repo
  let app

  beforeEach(() => {
    repo = createMemoryRepository()
    repo._reset()
    app = createApp({ repository: repo })
  })

  const register = (data) => request(app).post('/api/auth/register').send(data)

  it('注册成功：密码哈希存储、返回用户不含密码', async () => {
    const res = await register({ username: 'alice', email: 'alice@x.com', password: 'secret123' })
    expect(res.status).toBe(201)
    expect(res.body.code).toBe(0)
    expect(res.body.data.username).toBe('alice')
    expect(res.body.data.password_hash).toBeUndefined()
    expect(res.body.data.password).toBeUndefined()

    const stored = await repo.findUserByUsername('alice')
    expect(stored.password_hash).not.toBe('secret123')
    expect(stored.password_hash).toMatch(/^\$2a\$/)
  })

  it('注册冲突：重复用户名返回 409', async () => {
    const body = { username: 'bob', email: 'bob@x.com', password: 'pw' }
    await register(body)
    const res = await register({ ...body, email: 'bob2@x.com' })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe(409)
  })

  it('登录成功返回 JWT；密码错误返回 401', async () => {
    await register({ username: 'carol', email: 'carol@x.com', password: 'correct' })
    const ok = await request(app).post('/api/auth/login').send({ account: 'carol', password: 'correct' })
    expect(ok.status).toBe(200)
    expect(ok.body.data.token).toBeTruthy()

    const bad = await request(app).post('/api/auth/login').send({ account: 'carol', password: 'wrong' })
    expect(bad.status).toBe(401)
  })

  it('/me 未带 token 返回 401，带 token 返回当前用户', async () => {
    const noToken = await request(app).get('/api/auth/me')
    expect(noToken.status).toBe(401)

    await register({ username: 'dave', email: 'dave@x.com', password: 'pw' })
    const login = await request(app).post('/api/auth/login').send({ account: 'dave', password: 'pw' })
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`)
    expect(me.status).toBe(200)
    expect(me.body.data.username).toBe('dave')
  })

  it('无效/伪造 token 返回 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer forged.token.here')
    expect(res.status).toBe(401)
  })
})
