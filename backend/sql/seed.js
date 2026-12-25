// 生成演示账号与演示数据，按 DB_DRIVER 自动选择 SQLite / MySQL。
// 用法：npm run seed
import bcrypt from 'bcryptjs'
import { config } from '../src/config.js'

const DEMO = { username: 'demo', email: 'demo@example.com', password: 'demo1234' }

const DEMO_GARMENTS = [
  ['白色吊带', 'top', 'white', 'summer', 'casual', 'base'],
  ['灰色针织开衫', 'top', 'gray', 'autumn', 'casual', 'outer'],
  ['蓝色牛仔裤', 'bottom', 'blue', 'all', 'casual', 'regular'],
  ['黑色半身裙', 'bottom', 'black', 'all', 'work', 'regular'],
  ['白色运动鞋', 'shoes', 'white', 'all', 'casual', 'na'],
  ['黑色手提包', 'accessory', 'black', 'all', 'work', 'na']
]

async function seedWithRepo(repo) {
  const hash = await bcrypt.hash(DEMO.password, 10)
  let user = await repo.findUserByUsername(DEMO.username)
  if (!user) {
    user = await repo.createUser({ username: DEMO.username, email: DEMO.email, password_hash: hash })
  }
  const { total } = await repo.listGarments({ userId: user.id, offset: 0, limit: 1 })
  if (total === 0) {
    for (const [name, slot, color, season, occasion, layer] of DEMO_GARMENTS) {
      await repo.createGarment({
        user_id: user.id,
        name,
        image_url: `/uploads/demo-${slot}.png`,
        slot,
        color,
        season,
        occasion,
        layer
      })
    }
  }
  console.log(`[seed] 演示账号：${DEMO.username} / ${DEMO.password}（userId=${user.id}，driver=${config.db.driver}）`)
}

async function seedMysql() {
  const { query, closePool } = await import('../src/db/mysql.js')
  const hash = await bcrypt.hash(DEMO.password, 10)
  const existing = await query('SELECT id FROM users WHERE username = ?', [DEMO.username])
  let userId
  if (existing.length) {
    userId = existing[0].id
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId])
  } else {
    const r = await query(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [DEMO.username, DEMO.email, hash]
    )
    userId = r.insertId
  }

  const count = await query('SELECT COUNT(*) AS n FROM garments WHERE user_id = ?', [userId])
  if (count[0].n === 0) {
    for (const [name, slot, color, season, occasion, layer] of DEMO_GARMENTS) {
      await query(
        `INSERT INTO garments (user_id, name, image_url, slot, color, season, occasion, layer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, name, `/uploads/demo-${slot}.png`, slot, color, season, occasion, layer]
      )
    }
  }

  console.log(`[seed] 演示账号：${DEMO.username} / ${DEMO.password}（userId=${userId}，driver=mysql）`)
  await closePool()
}

async function seed() {
  if (config.db.driver === 'sqlite') {
    const { createSqliteRepository } = await import('../src/repositories/sqlite.js')
    const repo = createSqliteRepository(config.db.sqlitePath)
    try {
      await seedWithRepo(repo)
    } finally {
      repo.close()
    }
    return
  }
  await seedMysql()
}

seed().catch((err) => {
  console.error('[seed] 失败：', err.message)
  process.exitCode = 1
})