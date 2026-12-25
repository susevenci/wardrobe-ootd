-- 衣柜搭配系统 建表脚本
-- 执行：mysql -u root -p < sql/init.sql

CREATE DATABASE IF NOT EXISTS wardrobe
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE wardrobe;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS garments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  slot ENUM('top','bottom','shoes','accessory') NOT NULL,
  color VARCHAR(30) NOT NULL DEFAULT '',
  season ENUM('spring','summer','autumn','winter','all') NOT NULL DEFAULT 'all',
  occasion ENUM('casual','work','date','party','sport','all') NOT NULL DEFAULT 'all',
  layer ENUM('base','regular','outer','na') NOT NULL DEFAULT 'na',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_garments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_garments_user (user_id),
  INDEX idx_garments_user_slot (user_id, slot),
  INDEX idx_garments_filter (user_id, season, occasion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS outfits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  season VARCHAR(20) NOT NULL DEFAULT 'all',
  occasion VARCHAR(20) NOT NULL DEFAULT 'all',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_outfits_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_outfits_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS outfit_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  outfit_id INT NOT NULL,
  garment_id INT NOT NULL,
  slot ENUM('top','bottom','shoes','accessory') NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  layout_json TEXT NULL,
  CONSTRAINT fk_items_outfit FOREIGN KEY (outfit_id) REFERENCES outfits(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_garment FOREIGN KEY (garment_id) REFERENCES garments(id) ON DELETE CASCADE,
  INDEX idx_items_outfit (outfit_id),
  INDEX idx_items_order (outfit_id, slot, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ai_settings (
  user_id INT NOT NULL PRIMARY KEY,
  base_url VARCHAR(255) NOT NULL,
  api_key VARCHAR(255) NOT NULL,
  model VARCHAR(100) NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ai_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 演示账号：demo@example.com / demo1234（密码为 bcrypt 哈希，由 npm run seed 生成）
