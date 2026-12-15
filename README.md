# 衣柜搭配系统（Wardrobe Outfit Planner）

一个解决"衣服很多却不知道怎么搭"的全栈 Web 作品：上传自己的衣服、在搭配板上叠穿组合、获取基于标签规则的搭配推荐。

> 技术栈：Vue3 + Vite + Vue Router + Pinia（前端） / Node + Express + MySQL（后端）
> 本作品为《前端框架应用开发》项目化考核作品，独立完成。

## 目录结构

```
.
├── docs/        规范与实现计划（SPEC / ARCHITECTURE / API / 设计 / 计划）
├── frontend/    Vue3 + Vite 前端工程
├── backend/     Express + MySQL 后端工程
│   ├── sql/     建表脚本 init.sql + 演示数据 seed.js
│   └── src/     routes / controllers / services / repositories / middlewares
└── Ref/         考核要求与参考资料
```

## 快速开始

### 1. 数据库（MySQL）

```bash
# 安装 MySQL 后，导入建表脚本
mysql -u root -p < backend/sql/init.sql
# 配置环境变量（见下），然后生成演示数据
cd backend && cp .env.example .env && npm install && npm run seed
```

### 2. 后端

```bash
cd backend
npm install
npm run dev        # http://localhost:3001
npm test           # 单元测试 + API 级 E2E（内存仓储，无需 MySQL）
```

### 3. 前端

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # 构建
npm run test:unit -- --run   # 单元测试
```

> 本地无 MySQL 时，可设 `DB_DRIVER=memory` 让后端用内存仓储跑通全部接口（重启后数据清空，仅用于开发/演示）。前端 API 地址由 `VITE_API_BASE` 指定，默认 `http://localhost:3001/api`。

## 测试账号

- 演示账号：`demo` / `demo1234`（执行 `npm run seed` 后生成，含 6 件示例衣物）
- 也可在注册页自行创建账号

## 核心功能

- 注册登录 + JWT 鉴权 + 按用户隔离数据
- 衣柜：上传图片、打标签（部位/颜色/季节/场合/层级）、筛选分页、CRUD
- 搭配板：四个部位组的有序层栈，支持叠穿（如打底+毛衣+外套、长袜+裙子），调序与保存
- 规则推荐：按季节/场合过滤、layer 权重分层、季节目标层数、颜色协调，生成 3 套搭配并可一键载入搭配板微调

详细规格见 `docs/specs/SPEC.md`，实现计划见 `docs/plans/2026-12-15-wardrobe-implementation.md`。

## 测试与验证

- 后端：`npm test` —— 31 个测试（鉴权 / 衣柜 CRUD / 搭配叠穿 / 推荐规则 / API E2E 闭环），全部通过
- 前端：`npm run test:unit -- --run` —— 11 个测试（auth store / 搭配板层栈逻辑 / 布局）
- 浏览器 E2E：已用 browser-skill 验证完整闭环（注册→上传→叠穿搭配→保存→推荐→载入搭配板），截图确认视觉正常

## 部署

- 前端：Vercel / Netlify，设置 `VITE_API_BASE` 指向后端公网地址
- 后端：Render / 云主机（Node + pm2），MySQL 用云数据库；配置 `.env` 中的 DB 与 JWT 密钥
- 环境变量模板见 `backend/.env.example`；`.gitignore` 已排除 `.env`、`node_modules`、`uploads/`

## Git 说明

本目录是**独立 Git 仓库**，不并入父目录仓库。
