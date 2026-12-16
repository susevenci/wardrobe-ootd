import { config } from '../config.js'
import { createMemoryRepository } from './memory.js'
import { createMysqlRepository } from './mysql.js'
import { createSqliteRepository } from './sqlite.js'

export function createRepository(driver = config.db.driver) {
  if (driver === 'memory') return createMemoryRepository()
  if (driver === 'sqlite') return createSqliteRepository(config.db.sqlitePath)
  return createMysqlRepository()
}