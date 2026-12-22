// SQLite 数据库连接与建表（使用 Node 22 内置 node:sqlite，零外部依赖）
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

// node:sqlite 不在 Vite/Vitest 的内置模块清单里，用 createRequire 加载以绕开静态解析
const require = createRequire(import.meta.url)
const { DatabaseSync } = require('node:sqlite')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS garments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  image_url TEXT NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('top','bottom','shoes','accessory')),
  color TEXT NOT NULL DEFAULT '',
  season TEXT NOT NULL DEFAULT 'all',
  occasion TEXT NOT NULL DEFAULT 'all',
  layer TEXT NOT NULL DEFAULT 'na',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_garments_user ON garments(user_id);
CREATE INDEX IF NOT EXISTS idx_garments_user_slot ON garments(user_id, slot);
CREATE INDEX IF NOT EXISTS idx_garments_filter ON garments(user_id, season, occasion);

CREATE TABLE IF NOT EXISTS outfits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  season TEXT NOT NULL DEFAULT 'all',
  occasion TEXT NOT NULL DEFAULT 'all',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_outfits_user ON outfits(user_id);

CREATE TABLE IF NOT EXISTS outfit_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outfit_id INTEGER NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  garment_id INTEGER NOT NULL REFERENCES garments(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('top','bottom','shoes','accessory')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  layout_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_outfit ON outfit_items(outfit_id);
CREATE INDEX IF NOT EXISTS idx_items_order ON outfit_items(outfit_id, slot, sort_order);

CREATE TABLE IF NOT EXISTS ai_settings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  base_url TEXT NOT NULL,
  api_key TEXT NOT NULL,
  model TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
`

export function openSqlite(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec(SCHEMA)
  // 旧库 CREATE TABLE IF NOT EXISTS 不会补列，检测并自动迁移
  const cols = db.prepare('PRAGMA table_info(outfit_items)').all()
  if (!cols.some((c) => c.name === 'layout_json')) {
    db.exec('ALTER TABLE outfit_items ADD COLUMN layout_json TEXT')
  }
  return db
}

export default { openSqlite }