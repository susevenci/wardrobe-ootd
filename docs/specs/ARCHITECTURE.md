# 衣柜搭配系统 — 架构设计 (ARCHITECTURE)

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.0 |
| 日期 | 2026-12-15 |
| 关联文档 | SPEC.md / API.md |

## 1. 技术栈与选型理由

| 层 | 技术 | 理由 |
| --- | --- | --- |
| 前端 | Vue3 + Vite | 考核指定；组合式 API 适合状态逻辑复用。 |
| 路由 | Vue Router | SPA 多页面，支持路由守卫做鉴权。 |
| 状态 | Pinia | 管理用户会话、衣柜、搭配板状态，轻量直观。 |
| HTTP | axios | 请求封装、拦截器统一注入 Token 与错误处理。 |
| 测试 | Vitest + Playwright | 单测覆盖纯逻辑，E2E 覆盖核心闭环。 |
| 代码规范 | ESLint + Prettier | 统一风格，答辩体现工程质量。 |
| 后端 | Node.js + Express | 与前端同语言，学习成本低，生态成熟，易讲清。 |
| 数据库 | MySQL | 主流关系库，满足考核"主流数据库"要求，表关系清晰。 |
| 驱动 | mysql2 | 支持连接池与 Promise。 |
| 鉴权 | JWT (jsonwebtoken) + bcryptjs | 无状态鉴权，密码哈希存储。 |
| 上传 | multer | 本地 `uploads/` 存储图片，静态托管。 |

## 2. 系统分层

```
浏览器 (Vue3 SPA)
   │  HTTP/REST (JSON) + JWT in Authorization header
   ▼
Express 后端
   ├── routes       路由定义、参数校验
   ├── controllers  请求/响应编排
   ├── services     业务逻辑（推荐规则、搭配组装）
   ├── middlewares  鉴权、错误处理、上传
   └── db           连接池、SQL、迁移脚本
   ▼
MySQL 数据库
```

前端不直连数据库，所有数据经后端接口。

## 3. 目录结构

```
Final Project/
├── docs/
│   ├── specs/    SPEC.md / ARCHITECTURE.md / API.md
│   └── plans/    设计文档、实现计划
├── frontend/     Vue3 + Vite 工程（脚手架生成）
│   └── src/
│       ├── views/        登录/注册、衣柜、搭配板、推荐、我的搭配
│       ├── components/   GarmentCard/GarmentForm/OutfitBoard/OutfitStage/ImageCleanupDialog/RecommendationList
│       ├── utils/        outfit-layout（自动排版与布局规范化）/ image-cleanup（去底、主体保留与遮罩编辑）/ outfit-compose / garment-estimate
│       ├── stores/       auth / garments / outfits
│       ├── api/          axios 实例与各资源封装
│       └── router/       路由与守卫
├── backend/      Express 工程
│   ├── src/{routes,controllers,services,middlewares,db}/**
│   ├── sql/              建表脚本 init.sql + 已有库迁移脚本 migrate-*.sql + 初始化数据 seed.js
│   └── uploads/          图片（gitignore）
├── .env.example
└── README.md
```

核心模块职责补充（2026-12-21 局部重构）：

- `frontend/src/utils/outfit-layout.js`：虚拟坐标系（750×1000）布局纯函数，含 `autoLayoutForSlot` 自动排版、`normalizeLayout` / `clampLayout` 合法性校验与边界夹取、`resolveBoardItems` 解析绘制列表与层级。
- `frontend/src/utils/image-cleanup.js`：图片清理纯函数，含 `removeBackgroundMask` 边缘泛洪去底、`keepMainSubject` 剔除零散文字/水印、`foregroundBBox` 裁剪与手动橡皮擦/恢复/框选遮罩重放。
- `frontend/src/components/OutfitStage.vue`：可交互自由搭配画布，每件衣物为独立图层，支持选中、拖动、缩放、左右翻转、调序、重置位置与删除，并导出与画布布局一致的整套 PNG。
- `frontend/src/components/ImageCleanupDialog.vue`：图片清理工作台弹窗（单件添加/编辑、批量审核台共用），提供自动去底、手动擦除/恢复/框选、撤销/重做，确认后输出透明底 PNG `File`。

## 4. 数据库设计

### 4.1 ER 关系

```
users 1───N garments
users 1───N outfits
outfits 1───N outfit_items N───1 garments
```

- 一个用户有多件衣服、多套搭配。
- 一套搭配包含多个搭配项，每项引用一件衣服并记录部位与层序。

### 4.2 表结构

**users**
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT PK AUTO_INCREMENT | 主键 |
| username | VARCHAR(50) UNIQUE NOT NULL | 用户名 |
| email | VARCHAR(100) UNIQUE NOT NULL | 邮箱 |
| password_hash | VARCHAR(255) NOT NULL | bcrypt 哈希 |
| created_at | DATETIME | 创建时间 |

**garments**
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT PK AUTO_INCREMENT | 主键 |
| user_id | INT FK→users.id | 归属用户 |
| name | VARCHAR(100) | 名称 |
| image_url | VARCHAR(255) | 图片路径 |
| slot | ENUM('top','bottom','shoes','accessory') | 部位 |
| color | VARCHAR(30) | 颜色 |
| season | ENUM('spring','summer','autumn','winter','all') | 季节 |
| occasion | ENUM('casual','work','date','party','sport','all') | 场合 |
| layer | ENUM('base','regular','outer','na') | 层级标签（可选） |
| created_at | DATETIME | 创建时间 |

**outfits**
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT PK AUTO_INCREMENT | 主键 |
| user_id | INT FK→users.id | 归属用户 |
| name | VARCHAR(100) | 搭配名称 |
| season | VARCHAR(20) | 适用季节（冗余，便于展示） |
| occasion | VARCHAR(20) | 适用场合 |
| created_at | DATETIME | 创建时间 |

**outfit_items**（核心：支持叠穿层级）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | INT PK AUTO_INCREMENT | 主键 |
| outfit_id | INT FK→outfits.id | 所属搭配 |
| garment_id | INT FK→garments.id | 引用衣服 |
| slot | ENUM('top','bottom','shoes','accessory') | 所在部位 |
| sort_order | INT | 层序，越大越靠外/上层 |
| layout_json | TEXT NULL | 该搭配项的自由画布布局 JSON（`{ x, y, scale, flipH }`）；`NULL` 表示按自动排版渲染，旧数据兼容 |

### 4.3 索引

- `garments(user_id)`, `garments(user_id, slot)`, `garments(user_id, season, occasion)`
- `outfits(user_id)`
- `outfit_items(outfit_id)`, `outfit_items(outfit_id, slot, sort_order)`
- 外键：`ON DELETE CASCADE`（删衣服时清理搭配项；删搭配时清理搭配项）。

## 5. 核心领域模型：叠穿层级

- 搭配板每个 `slot` 是一个**有序层栈**：`[{garment, sort_order}, ...]`。
- 拖拽改变顺序 → 更新 `sort_order`（如 0,1,2）。渲染时数值大者覆盖在上。
- 层级标签 `layer` 与层序 `sort_order` 职责不同：
  - `layer` 是衣服的**静态属性**，指导推荐"该叠几层、谁在内谁在外"。
  - `sort_order` 是搭配中的**动态位置**，由用户自由拖动决定。
- 推荐时用 `layer` 生成合理的初始层序；用户可在搭配板自由覆盖。

## 6. 推荐引擎设计

`services/recommend.js` — 纯函数，便于单测：

```
recommend(garments, { season, occasion, count = 3 }) → Outfit[]
```

步骤：过滤 → 按 slot 分组 → 组内按 layer 权重排序 → 按季节目标层数抽取 → 颜色协调校验 → 组合去重 → 返回 count 套。
规则数据（季节层数、中性色集合、layer 权重）抽为配置常量，便于调整与讲解。

## 7. 鉴权与安全

- 注册密码 bcrypt 哈希，永不返回明文。
- 登录签发 JWT（含 `userId`, 过期时间），前端存 localStorage，axios 拦截器加 `Authorization: Bearer <token>`。
- 后端 `auth` 中间件解析校验 token，注入 `req.user`。
- 所有资源查询强制带 `user_id` 条件；越权返回 403。
- multer 限制文件类型（`image/*`）与大小；文件名重命名防路径穿越。

## 8. 部署架构

- 前端：Vercel / Netlify（静态托管，`VITE_API_BASE` 指向后端）。
- 后端：Render / 云服务器（Node 进程 + pm2），MySQL 用云数据库或同机 MySQL。
- 环境变量：`.env.example` 提供模板（DB 连接、JWT 密钥、端口）。
- 运维：日志记录到文件，数据库定期备份（mysqldump）。
