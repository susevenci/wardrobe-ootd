// 生成演示账号与演示数据（MySQL 模式）。
// 用法：配置好 .env 后运行 `node sql/seed.js`
import bcrypt from 'bcryptjs'
import { query, closePool } from '../src/db/mysql.js'

const DEMO = { username: 'demo', email: 'demo@example.com', password: 'demo1234' }

async function seed() {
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
    const items = [
      ['白色吊带', 'top', 'white', 'summer', 'casual', 'base'],
      ['灰色针织开衫', 'top', 'gray', 'autumn', 'casual', 'outer'],
      ['蓝色牛仔裤', 'bottom', 'blue', 'all', 'casual', 'regular'],
      ['黑色半身裙', 'bottom', 'black', 'all', 'work', 'regular'],
      ['白色运动鞋', 'shoes', 'white', 'all', 'casual', 'na'],
      ['黑色手提包', 'accessory', 'black', 'all', 'work', 'na']
    ]
    for (const [name, slot, color, season, occasion, layer] of items) {
      await query(
        `INSERT INTO garments (user_id, name, image_url, slot, color, season, occasion, layer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, name, `/uploads/demo-${slot}.png`, slot, color, season, occasion, layer]
      )
    }
  }

  console.log(`[seed] 演示账号：${DEMO.username} / ${DEMO.password}（userId=${userId}）`)
  await closePool()
}

seed().catch((err) => {
  console.error('[seed] 失败：', err.message)
  process.exitCode = 1
})
