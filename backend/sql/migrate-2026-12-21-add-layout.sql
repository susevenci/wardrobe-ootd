-- 已有 MySQL 库执行；新库直接用 init.sql
ALTER TABLE outfit_items ADD COLUMN layout_json TEXT NULL;
