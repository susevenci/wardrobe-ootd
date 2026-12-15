// 内存数据仓库：用于单测与本地无 MySQL 时跑通接口。
// 与 mysql.js 暴露相同的接口，业务逻辑层无需关心底层实现。

const tables = () => ({
  users: [],
  garments: [],
  outfits: [],
  outfit_items: []
})

let store = tables()

let ids = { users: 0, garments: 0, outfits: 0, outfit_items: 0 }

const nextId = (table) => ++ids[table]

export const memoryDb = {
  reset() {
    store = tables()
    ids = { users: 0, garments: 0, outfits: 0, outfit_items: 0 }
  },

  async query(sql, params = []) {
    // 仅支持本项目需要的极简查询语义；测试直接操作表更常见。
    return { rows: [], affectedRows: 0 }
  },

  table(name) {
    if (!store[name]) throw new Error(`unknown table: ${name}`)
    return store[name]
  },

  insert(table, row) {
    const record = { id: nextId(table), ...row }
    store[table].push(record)
    return record
  },

  find(table, predicate) {
    return store[table].find(predicate) || null
  },

  filter(table, predicate) {
    return store[table].filter(predicate)
  },

  update(table, id, patch) {
    const record = store[table].find((r) => r.id === id)
    if (!record) return null
    Object.assign(record, patch)
    return record
  },

  remove(table, predicate) {
    const before = store[table].length
    store[table] = store[table].filter((r) => !predicate(r))
    return before - store[table].length
  }
}

export default memoryDb
