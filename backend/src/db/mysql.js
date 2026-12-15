import mysql from 'mysql2/promise'
import { config } from '../config.js'

let pool

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.name,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: true
    })
  }
  return pool
}

export async function query(sql, params) {
  const [rows] = await getPool().execute(sql, params)
  return rows
}

export async function closePool() {
  if (pool) {
    await pool.end()
    pool = undefined
  }
}

export default { query, getPool, closePool }
