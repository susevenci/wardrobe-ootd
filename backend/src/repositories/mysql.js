// MySQL 仓储：生产实现，接口与 memory.js 一致。
import { query } from '../db/mysql.js'

const SLOT_ORDER = "FIELD(slot, 'top','bottom','shoes','accessory')"

export function createMysqlRepository() {
  return {
    // ---- users ----
    async createUser({ username, email, password_hash }) {
      const result = await query(
        'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
        [username, email, password_hash]
      )
      return { id: result.insertId, username, email, password_hash }
    },
    async findUserByUsername(username) {
      const rows = await query('SELECT * FROM users WHERE username = ?', [username])
      return rows[0] || null
    },
    async findUserByEmail(email) {
      const rows = await query('SELECT * FROM users WHERE email = ?', [email])
      return rows[0] || null
    },
    async findUserById(userId) {
      const rows = await query('SELECT * FROM users WHERE id = ?', [userId])
      return rows[0] || null
    },
    async findUserByAccount(account) {
      const rows = await query('SELECT * FROM users WHERE username = ? OR email = ?', [account, account])
      return rows[0] || null
    },

    // ---- garments ----
    async createGarment(data) {
      const { user_id, name, image_url, slot, color, season, occasion, layer } = data
      const result = await query(
        `INSERT INTO garments (user_id, name, image_url, slot, color, season, occasion, layer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [user_id, name, image_url, slot, color, season, occasion, layer]
      )
      return { id: result.insertId, ...data }
    },
    async findGarment(garmentId) {
      const rows = await query('SELECT * FROM garments WHERE id = ?', [garmentId])
      return rows[0] || null
    },
    async findGarmentsByIds(ids) {
      if (!ids.length) return []
      const placeholders = ids.map(() => '?').join(',')
      return query(`SELECT * FROM garments WHERE id IN (${placeholders})`, ids)
    },
    async updateGarment(garmentId, userId, patch) {
      const fields = []
      const values = []
      for (const key of ['name', 'image_url', 'slot', 'color', 'season', 'occasion', 'layer']) {
        if (patch[key] !== undefined) {
          fields.push(`${key} = ?`)
          values.push(patch[key])
        }
      }
      if (!fields.length) return this.findGarment(garmentId)
      values.push(garmentId, userId)
      await query(`UPDATE garments SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values)
      return this.findGarment(garmentId)
    },
    async deleteGarment(garmentId, userId) {
      const result = await query('DELETE FROM garments WHERE id = ? AND user_id = ?', [garmentId, userId])
      return result.affectedRows
    },
    async listGarments({ userId, slot, season, occasion, keyword, offset, limit }) {
      const where = ['user_id = ?']
      const params = [userId]
      if (slot) { where.push('slot = ?'); params.push(slot) }
      if (season) { where.push('(season = ? OR season = "all")'); params.push(season) }
      if (occasion) { where.push('(occasion = ? OR occasion = "all")'); params.push(occasion) }
      if (keyword) { where.push('name LIKE ?'); params.push(`%${keyword}%`) }
      const clause = where.join(' AND ')
      const totalRows = await query(`SELECT COUNT(*) AS n FROM garments WHERE ${clause}`, params)
      const rows = await query(
        `SELECT * FROM garments WHERE ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      )
      return { rows, total: totalRows[0].n }
    },

    // ---- outfits ----
    async createOutfit({ userId, name, season, occasion }) {
      const result = await query(
        'INSERT INTO outfits (user_id, name, season, occasion) VALUES (?, ?, ?, ?)',
        [userId, name, season, occasion]
      )
      return { id: result.insertId, user_id: userId, name, season, occasion }
    },
    async findOutfit(outfitId) {
      const rows = await query('SELECT * FROM outfits WHERE id = ?', [outfitId])
      return rows[0] || null
    },
    async updateOutfit(outfitId, userId, patch) {
      const fields = []
      const values = []
      for (const key of ['name', 'season', 'occasion']) {
        if (patch[key] !== undefined) { fields.push(`${key} = ?`); values.push(patch[key]) }
      }
      if (!fields.length) return this.findOutfit(outfitId)
      values.push(outfitId, userId)
      await query(`UPDATE outfits SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values)
      return this.findOutfit(outfitId)
    },
    async deleteOutfit(outfitId, userId) {
      const result = await query('DELETE FROM outfits WHERE id = ? AND user_id = ?', [outfitId, userId])
      return result.affectedRows
    },
    async listOutfits({ userId, offset, limit }) {
      const totalRows = await query('SELECT COUNT(*) AS n FROM outfits WHERE user_id = ?', [userId])
      const rows = await query(
        'SELECT * FROM outfits WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
        [userId, limit, offset]
      )
      return { rows, total: totalRows[0].n }
    },

    // ---- outfit_items ----
    async replaceItems(outfitId, items) {
      await query('DELETE FROM outfit_items WHERE outfit_id = ?', [outfitId])
      for (const it of items) {
        await query(
          'INSERT INTO outfit_items (outfit_id, garment_id, slot, sort_order, layout_json) VALUES (?, ?, ?, ?, ?)',
          [outfitId, it.garment_id, it.slot, it.sort_order, it.layout_json ?? null]
        )
      }
    },
    async listItems(outfitId) {
      return query(
        `SELECT * FROM outfit_items WHERE outfit_id = ? ORDER BY ${SLOT_ORDER}, sort_order`,
        [outfitId]
      )
    },

    // ---- ai_settings ----
    async getAiSetting(userId) {
      const rows = await query('SELECT * FROM ai_settings WHERE user_id = ?', [userId])
      return rows[0] || null
    },
    async saveAiSetting(userId, { base_url, api_key, model }) {
      await query(
        `INSERT INTO ai_settings (user_id, base_url, api_key, model) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE base_url = VALUES(base_url), api_key = VALUES(api_key), model = VALUES(model)`,
        [userId, base_url, api_key, model]
      )
      return this.getAiSetting(userId)
    },
    async deleteAiSetting(userId) {
      const result = await query('DELETE FROM ai_settings WHERE user_id = ?', [userId])
      return result.affectedRows
    }
  }
}
