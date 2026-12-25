// SQLite 仓储：本地持久化实现，接口与 memory.js / mysql.js 一致。
import { config } from '../config.js'
import { openSqlite } from '../db/sqlite.js'

const row = (r) => (r ? { ...r } : null)

export function createSqliteRepository(dbPath = config.db.sqlitePath) {
  const db = openSqlite(dbPath)

  const get = (sql, params = []) => row(db.prepare(sql).get(...params))
  const all = (sql, params = []) => db.prepare(sql).all(...params).map((r) => ({ ...r }))
  const run = (sql, params = []) => db.prepare(sql).run(...params)

  function findGarment(garmentId) {
    return get('SELECT * FROM garments WHERE id = ?', [garmentId])
  }
  function findOutfit(outfitId) {
    return get('SELECT * FROM outfits WHERE id = ?', [outfitId])
  }

  return {
    close() {
      db.close()
    },

    // ---- users ----
    async createUser({ username, email, password_hash }) {
      const r = run(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
        [username, email, password_hash]
      )
      return get('SELECT * FROM users WHERE id = ?', [Number(r.lastInsertRowid)])
    },
    async findUserByUsername(username) {
      return get('SELECT * FROM users WHERE username = ?', [username])
    },
    async findUserByEmail(email) {
      return get('SELECT * FROM users WHERE email = ?', [email])
    },
    async findUserById(userId) {
      return get('SELECT * FROM users WHERE id = ?', [userId])
    },
    async findUserByAccount(account) {
      return get('SELECT * FROM users WHERE username = ? OR email = ?', [account, account])
    },

    // ---- garments ----
    async createGarment({ user_id, name, image_url, slot, color, season, occasion, layer }) {
      const r = run(
        `INSERT INTO garments (user_id, name, image_url, slot, color, season, occasion, layer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [user_id, name, image_url, slot, color, season, occasion, layer]
      )
      return findGarment(Number(r.lastInsertRowid))
    },
    findGarment,
    async findGarmentsByIds(ids) {
      if (!ids.length) return []
      const placeholders = ids.map(() => '?').join(',')
      return all(`SELECT * FROM garments WHERE id IN (${placeholders})`, ids)
    },
    async updateGarment(garmentId, userId, patch) {
      const existing = findGarment(garmentId)
      if (!existing || existing.user_id !== userId) return null
      const fields = []
      const values = []
      for (const key of ['name', 'image_url', 'slot', 'color', 'season', 'occasion', 'layer']) {
        if (patch[key] !== undefined) {
          fields.push(`${key} = ?`)
          values.push(patch[key])
        }
      }
      if (!fields.length) return existing
      values.push(garmentId, userId)
      run(`UPDATE garments SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values)
      return findGarment(garmentId)
    },
    async deleteGarment(garmentId, userId) {
      const r = run('DELETE FROM garments WHERE id = ? AND user_id = ?', [garmentId, userId])
      return Number(r.changes)
    },
    async listGarments({ userId, slot, season, occasion, keyword, offset, limit }) {
      const where = ['user_id = ?']
      const params = [userId]
      if (slot) { where.push('slot = ?'); params.push(slot) }
      if (season) { where.push("(season = ? OR season = 'all')"); params.push(season) }
      if (occasion) { where.push("(occasion = ? OR occasion = 'all')"); params.push(occasion) }
      if (keyword) { where.push('name LIKE ?'); params.push(`%${keyword}%`) }
      const clause = where.join(' AND ')
      const total = get(`SELECT COUNT(*) AS n FROM garments WHERE ${clause}`, params).n
      const rows = all(
        `SELECT * FROM garments WHERE ${clause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      )
      return { rows, total }
    },

    // ---- outfits ----
    async createOutfit({ userId, name, season, occasion }) {
      const r = run(
        'INSERT INTO outfits (user_id, name, season, occasion) VALUES (?, ?, ?, ?)',
        [userId, name, season, occasion]
      )
      return findOutfit(Number(r.lastInsertRowid))
    },
    findOutfit,
    async updateOutfit(outfitId, userId, patch) {
      const existing = findOutfit(outfitId)
      if (!existing || existing.user_id !== userId) return null
      const fields = []
      const values = []
      for (const key of ['name', 'season', 'occasion']) {
        if (patch[key] !== undefined) {
          fields.push(`${key} = ?`)
          values.push(patch[key])
        }
      }
      if (!fields.length) return existing
      values.push(outfitId, userId)
      run(`UPDATE outfits SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values)
      return findOutfit(outfitId)
    },
    async deleteOutfit(outfitId, userId) {
      const r = run('DELETE FROM outfits WHERE id = ? AND user_id = ?', [outfitId, userId])
      return Number(r.changes)
    },
    async listOutfits({ userId, offset, limit }) {
      const total = get('SELECT COUNT(*) AS n FROM outfits WHERE user_id = ?', [userId]).n
      const rows = all(
        'SELECT * FROM outfits WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?',
        [userId, limit, offset]
      )
      return { rows, total }
    },

    // ---- outfit_items ----
    async replaceItems(outfitId, items) {
      db.exec('BEGIN')
      try {
        run('DELETE FROM outfit_items WHERE outfit_id = ?', [outfitId])
        for (const it of items) {
          run(
            'INSERT INTO outfit_items (outfit_id, garment_id, slot, sort_order, layout_json) VALUES (?, ?, ?, ?, ?)',
            [outfitId, it.garment_id, it.slot, it.sort_order, it.layout_json ?? null]
          )
        }
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
    async listItems(outfitId) {
      return all(
        `SELECT * FROM outfit_items WHERE outfit_id = ?
         ORDER BY CASE slot WHEN 'top' THEN 0 WHEN 'bottom' THEN 1 WHEN 'shoes' THEN 2 ELSE 3 END,
                  sort_order ASC, id ASC`,
        [outfitId]
      )
    },

    // ---- ai_settings ----
    async getAiSetting(userId) {
      return get('SELECT * FROM ai_settings WHERE user_id = ?', [userId])
    },
    async saveAiSetting(userId, { base_url, api_key, model }) {
      run(
        `INSERT INTO ai_settings (user_id, base_url, api_key, model, updated_at)
         VALUES (?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
         ON CONFLICT(user_id) DO UPDATE SET
           base_url = excluded.base_url,
           api_key = excluded.api_key,
           model = excluded.model,
           updated_at = excluded.updated_at`,
        [userId, base_url, api_key, model]
      )
      return get('SELECT * FROM ai_settings WHERE user_id = ?', [userId])
    },
    async deleteAiSetting(userId) {
      const r = run('DELETE FROM ai_settings WHERE user_id = ?', [userId])
      return Number(r.changes)
    }
  }
}

export default { createSqliteRepository }