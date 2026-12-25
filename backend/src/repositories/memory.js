// 内存仓储：接口与 mysql.js 一致，供单测与本地无 MySQL 时使用。
const clone = (obj) => (obj ? { ...obj } : obj)

export function createMemoryRepository() {
  let state = { users: [], garments: [], outfits: [], items: [], aiSettings: [] }
  let seq = { users: 0, garments: 0, outfits: 0, items: 0 }
  const id = (k) => ++seq[k]

  return {
    _reset() {
      state = { users: [], garments: [], outfits: [], items: [], aiSettings: [] }
      seq = { users: 0, garments: 0, outfits: 0, items: 0 }
    },
    _state: () => state,

    // ---- users ----
    async createUser({ username, email, password_hash }) {
      const row = { id: id('users'), username, email, password_hash }
      state.users.push(row)
      return clone(row)
    },
    async findUserByUsername(username) {
      return clone(state.users.find((u) => u.username === username))
    },
    async findUserByEmail(email) {
      return clone(state.users.find((u) => u.email === email))
    },
    async findUserById(userId) {
      return clone(state.users.find((u) => u.id === userId))
    },
    async findUserByAccount(account) {
      return clone(state.users.find((u) => u.username === account || u.email === account))
    },

    // ---- garments ----
    async createGarment(data) {
      const row = { id: id('garments'), created_at: new Date(), ...data }
      state.garments.push(row)
      return clone(row)
    },
    async findGarment(garmentId) {
      return clone(state.garments.find((g) => g.id === garmentId))
    },
    async findGarmentsByIds(ids) {
      const set = new Set(ids)
      return state.garments.filter((g) => set.has(g.id)).map(clone)
    },
    async updateGarment(garmentId, userId, patch) {
      const g = state.garments.find((x) => x.id === garmentId && x.user_id === userId)
      if (!g) return null
      Object.assign(g, patch)
      return clone(g)
    },
    async deleteGarment(garmentId, userId) {
      const idx = state.garments.findIndex((x) => x.id === garmentId && x.user_id === userId)
      if (idx === -1) return 0
      const [removed] = state.garments.splice(idx, 1)
      state.items = state.items.filter((it) => it.garment_id !== removed.id)
      return 1
    },
    async listGarments({ userId, slot, season, occasion, keyword, offset, limit }) {
      let list = state.garments.filter((g) => g.user_id === userId)
      if (slot) list = list.filter((g) => g.slot === slot)
      if (season) list = list.filter((g) => g.season === season || g.season === 'all')
      if (occasion) list = list.filter((g) => g.occasion === occasion || g.occasion === 'all')
      if (keyword) list = list.filter((g) => g.name.toLowerCase().includes(keyword.toLowerCase()))
      const total = list.length
      const rows = list.slice(offset, offset + limit).map(clone)
      return { rows, total }
    },

    // ---- outfits ----
    async createOutfit({ userId, name, season, occasion }) {
      const row = { id: id('outfits'), user_id: userId, name, season, occasion, created_at: new Date() }
      state.outfits.push(row)
      return clone(row)
    },
    async findOutfit(outfitId) {
      return clone(state.outfits.find((o) => o.id === outfitId))
    },
    async updateOutfit(outfitId, userId, patch) {
      const o = state.outfits.find((x) => x.id === outfitId && x.user_id === userId)
      if (!o) return null
      Object.assign(o, patch)
      return clone(o)
    },
    async deleteOutfit(outfitId, userId) {
      const idx = state.outfits.findIndex((x) => x.id === outfitId && x.user_id === userId)
      if (idx === -1) return 0
      state.outfits.splice(idx, 1)
      state.items = state.items.filter((it) => it.outfit_id !== outfitId)
      return 1
    },
    async listOutfits({ userId, offset, limit }) {
      const list = state.outfits.filter((o) => o.user_id === userId)
      const total = list.length
      const rows = list.slice(offset, offset + limit).map(clone).reverse()
      return { rows, total }
    },

    // ---- outfit_items ----
    async replaceItems(outfitId, items) {
      state.items = state.items.filter((it) => it.outfit_id !== outfitId)
      for (const it of items) {
        state.items.push({ id: id('items'), outfit_id: outfitId, ...it })
      }
    },
    async listItems(outfitId) {
      return state.items
        .filter((it) => it.outfit_id === outfitId)
        .map(clone)
        .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] || a.sort_order - b.sort_order)
    },

    // ---- ai_settings ----
    async getAiSetting(userId) {
      return clone(state.aiSettings.find((s) => s.user_id === userId))
    },
    async saveAiSetting(userId, { base_url, api_key, model }) {
      const row = { user_id: userId, base_url, api_key, model, updated_at: new Date() }
      const idx = state.aiSettings.findIndex((s) => s.user_id === userId)
      if (idx >= 0) state.aiSettings[idx] = row
      else state.aiSettings.push(row)
      return clone(row)
    },
    async deleteAiSetting(userId) {
      const before = state.aiSettings.length
      state.aiSettings = state.aiSettings.filter((s) => s.user_id !== userId)
      return before - state.aiSettings.length
    }
  }
}

const SLOT_ORDER = { top: 0, bottom: 1, shoes: 2, accessory: 3 }
