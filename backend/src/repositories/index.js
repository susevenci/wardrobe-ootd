import { config } from '../config.js'
import { createMemoryRepository } from './memory.js'
import { createMysqlRepository } from './mysql.js'

export function createRepository(driver = config.db.driver) {
  return driver === 'memory' ? createMemoryRepository() : createMysqlRepository()
}
