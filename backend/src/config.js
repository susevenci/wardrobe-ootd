import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config()

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10)
  return Number.isNaN(n) ? fallback : n
}

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sqlitePath = process.env.SQLITE_PATH
  ? path.resolve(backendRoot, process.env.SQLITE_PATH)
  : path.join(backendRoot, 'data', 'wardrobe.db')

export const config = {
  port: int(process.env.PORT, 3001),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: int(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'wardrobe',
    driver: process.env.DB_DRIVER || 'sqlite',
    sqlitePath
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  ai: {
    baseUrl: process.env.AI_BASE_URL || '',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || ''
  }
}