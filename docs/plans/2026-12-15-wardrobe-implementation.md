# 衣柜搭配系统 — 实现计划

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-15 |
| 原则 | TDD（先写失败测试 → 实现 → 通过 → 重构） |
| 关联 | ../specs/*.md / 2026-12-15-wardrobe-design.md |

## 目录布局决策

项目根下 `frontend/`（Vue3 脚手架）与 `backend/`（Express）分离，文档在 `docs/`。脚手架在 `frontend/` 生成，避免污染根目录与 `Ref/` 资料。

## 阶段划分

### 阶段 0：脚手架与工程初始化
- [ ] `create-vue` 生成 `frontend/`：Router + Pinia + Vitest + ESLint + Prettier（JS，不用 TS，降低讲解成本）。
- [ ] `npm install`，跑通 `npm run dev` / `build` / `test:unit`。
- [ ] 初始化 `backend/`：`package.json` + Express + mysql2 + jwt + bcryptjs + multer。
- [ ] `.env.example`、`.gitignore`（node_modules、uploads、.env）、根 `README.md` 骨架。

### 阶段 1：数据库与鉴权（后端 TDD）
- [ ] `sql/init.sql`：建 users/garments/outfits/outfit_items + 索引 + 外键；演示数据（测试账号）。
- [ ] db 连接池模块。
- [ ] 测试先行：注册（密码哈希、唯一性）、登录（签发 token）、me、鉴权中间件、越权拦截。
- [ ] 通过 `backend/npm test`。

### 阶段 2：衣柜 CRUD（后端 + 前端）
- [ ] 后端测试先行：garments CRUD、筛选分页、归属校验、上传校验。
- [ ] 前端：axios 封装（token 注入、错误拦截）、auth store、路由守卫。
- [ ] 页面：登录/注册、衣柜（列表/筛选/上传表单 GarmentForm/GarmentCard）。

### 阶段 3：叠穿搭配板（核心）
- [ ] 后端测试先行：outfits 保存（items 全量替换、归属校验）、详情按 slot+sort_order 排序、删除级联。
- [ ] 前端 `OutfitBoard`：四部位组、拖拽入槽、层栈内调序、移除、保存。
- [ ] 页面：搭配板、我的搭配。

### 阶段 4：规则推荐
- [ ] 后端纯函数 `recommend` 单测：过滤、分组、layer 权重、季节层数、颜色协调、去重。
- [ ] 接入 `POST /api/recommendations`。
- [ ] 前端推荐页 + 一键载入搭配板。

### 阶段 5：联调、E2E 与部署
- [ ] Playwright E2E：注册登录 → 上传 → 搭配 → 推荐闭环。
- [ ] 响应式适配（手机/桌面）检查。
- [ ] 部署前端（Vercel/Netlify）+ 后端（Render/云主机）+ MySQL；填 `.env`。
- [ ] README 补齐：启动文档、测试账号、部署链接、架构说明。

## 每步 TDD 循环

1. 写一个失败测试（描述期望行为）。
2. 运行测试确认失败（红）。
3. 写最小实现让其通过（绿）。
4. 重构并保持测试通过。
5. 提交（有意义的 commit message）。

## 风险与缓解

| 风险 | 缓解 |
| --- | --- |
| MySQL 本地环境未就绪 | 先用 Docker 或本地 MySQL，连接串走 `.env`；CI 可用内存库替身做单测 |
| 拖拽层级交互复杂 | 先实现按钮调序保证可用，再增强拖拽 |
| 部署平台免费额度/休眠 | README 写明冷启动；后端保活或选付费低档 |
| AI 识图后续扩展 | 推荐与上传逻辑解耦，接口预留即可 |
