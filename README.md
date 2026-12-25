# 衣柜搭配系统（Wardrobe Outfit Planner）

一个解决"衣服很多却不知道怎么搭"的全栈 Web 作品：上传自己的衣服、在搭配板上叠穿组合、获取基于标签规则的搭配推荐。

> 技术栈：Vue3 + Vite + Vue Router + Pinia（前端） / Node + Express + SQLite（本地默认）/ MySQL（可选线上）后端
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

### 1. 数据库

本地默认使用 Node 内置 SQLite（`node:sqlite`，需 Node ≥ 22.5），**无需安装 MySQL**，数据落盘到 `backend/data/wardrobe.db`，重启后衣柜与搭配都还在。

```bash
cd backend
cp .env.example .env   # 默认已是 DB_DRIVER=sqlite
npm install
npm run seed           # 可选：生成 demo 账号与示例衣物（按当前 DB_DRIVER 写入）
```

- 想换/清空本地数据：改 `.env` 的 `SQLITE_PATH`，或直接删除 `backend/data/wardrobe.db`（已 gitignore）。
- 线上用 MySQL：`.env` 设 `DB_DRIVER=mysql` 与连接信息，新库先导入建表脚本 `mysql -u root -p < backend/sql/init.sql`；已有库升级执行 `backend/sql/migrate-2026-12-21-add-layout.sql`（新增 `outfit_items.layout_json` 列）。
- 临时演示不想落盘：`DB_DRIVER=memory`（重启清空）。

### 2. 后端

```bash
cd backend
npm install
npm run dev        # http://localhost:3001
npm test           # 单元测试 + API 级 E2E（测试用内存仓储与临时 SQLite 文件）
```

一键启动（Windows）：项目根目录双击 `start-dev.bat`，会同时拉起后端（默认 sqlite）与前端开发服务器。

### 3. 前端

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # 构建
npm run test:unit -- --run   # 单元测试
```

> 前端 API 地址由 `VITE_API_BASE` 指定，默认 `http://localhost:3001/api`。

### 4. AI 识图配置（可选）

不配 AI 也能用：上传衣服时前端会用「文件名关键词 + 主色 + 宽高比」本地估算标签，拿不准的标「待确认」。

想更准，可配置兼容 OpenAI 协议的多模态模型（如通义千问 VL、硅基流动等）：

- 方式一：登录网页进入「设置」页，填 Base URL 与 API Key → 点「测试连接并获取模型」→ 下拉选模型 → 保存到后端（API Key 只回掩码，不明文下发）。
- 方式二：在 `backend/.env` 填 `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` 作为默认值；设置页保存的值优先于 `.env`，可一键「恢复 .env 默认」。

## 测试账号

- 演示账号：`demo` / `demo1234`（执行 `npm run seed` 后生成，含 6 件示例衣物）
- 也可在注册页自行创建账号

## 核心功能

- 注册登录 + JWT 鉴权 + 按用户隔离数据；SQLite 默认持久化，重启不丢衣柜与搭配
- 衣柜：单件上传（自动估算名称/部位/颜色/季节/层级，可点「AI 识别标签」）、**批量添加审核台**（一次选多张图 → 自动估算 → 统一设置一键写回 → 逐件确认后并发保存，单件失败可重试）、筛选分页、CRUD
- 搭配板：四个部位组的有序层栈，支持叠穿（如打底+毛衣+外套、长袜+裙子），调序与保存
- **整套穿搭合成图**：用 Canvas 把各部位衣物去底后排成一张上身效果图（上装压裤腰、鞋在裤脚前；去底失败自动退化为白底圆角卡片），支持「下载整套图」，并接入搭配板与「我的搭配」列表
- **图片清理工作台**：单件添加/编辑、批量审核台、编辑已有衣物三个入口共用，浏览器内自动去底并剔除零散品牌文字/水印，支持橡皮擦/恢复/框选删除与撤销/重做，导出透明底 PNG 作为衣物图
- **自由搭配画布与布局持久化**：同部位多件衣物全部可见并自动错开，可独立选中、拖动、缩放、左右翻转、调序、重置位置与删除；布局随搭配存入 `outfit_items.layout_json`，旧搭配自动排版兼容，画布、下载 PNG 与「我的搭配」缩略图共用同一布局，所见即所得
- **多入口单件删除**：画布选中删除（含键盘 Delete/Backspace）、卡组收起态 `×`、展开态「移除」、衣柜点选「加入/移出」切换，均可单独移出一件而不必清空整套
- 规则推荐：按季节/场合过滤、layer 权重分层、季节目标层数、颜色协调，生成 3 套搭配并可一键载入搭配板微调
- 设置页（`/settings`）：配置 AI Base URL / API Key，测试连接拉取 `/models` 列表下拉选模型，保存到后端

详细规格见 `docs/specs/SPEC.md`，实现计划见 `docs/plans/2026-12-15-wardrobe-implementation.md`；界面视觉改版设计见 `docs/superpowers/specs/2026-12-23-wardrobe-ui-revamp-design.md`，实现计划见 `docs/superpowers/plans/2026-12-23-wardrobe-ui-revamp.md`。

## 界面视觉与素材

全站采用「法式复古衣橱 / 时装手账」视觉语言：燕麦奶白纸纹底 + 浓缩咖啡文字 + 陶土棕主色 + 橄榄绿点缀，衬线标题、吊牌、裁缝虚线、衣架与复古插画；含路由转场、滚动显现、卡片错落入场、悬停抬升、弹窗弹性进入、成功 Toast 与 2 个 Lottie 动画，全部尊重 `prefers-reduced-motion`（减少动态偏好下自动关闭循环/位移动画并回退静态图标），并支持键盘焦点、跳过链接与移动端抽屉导航。

| 素材 | 数量 | 来源与许可 | 本地位置 |
| --- | --- | --- | --- |
| 图标 | 38 个 SVG | IconScout（22 个，免费）/ Phosphor Icons（16 个，MIT） | `frontend/src/assets/icons/` |
| Lottie 动画 | 2 个 JSON | IconScout（免费），运行时按品牌色重映射 | `frontend/src/assets/lottie/` |
| 插画 | 2 张 SVG | Design Circle（免费、无需署名） | `frontend/src/assets/illustrations/` |

- 全部素材已本地化，通过 `frontend/src/utils/icons.js` 的 `?raw` glob 内联打包，图标统一继承 `currentColor`；运行时不请求 IconScout / Google Fonts，断网也能完整显示。
- 唯一新增运行时依赖为 `lottie-web`（按需动态加载轻量版 `lottie_light`），仅用于首页衣架与保存成功 Toast；减少动态偏好或不支持 IntersectionObserver 的环境自动渲染静态图标兜底。

## 测试与验证

- 后端：`npm test` —— 56 个测试（鉴权 / 衣柜 CRUD / 搭配叠穿 / 推荐规则 / API E2E / SQLite 持久化与重启重开 / AI 设置与识图代理），全部通过
- 前端：`npm run test:unit -- --run` —— 116 个测试（auth store / 搭配板层栈逻辑 / 布局 / 整套合成图布局与去底 / AI 设置页 / 本地估算 / 图片压缩 / 批量审核台 / 图片清理 / 自由画布 / 图标规范化 / Lottie 降级 / 全局壳与导航 / Toast / 首页 / 衣物卡片 / 推荐页），全部通过
- 重启持久化冒烟：以临时 SQLite 文件启动后端 → 注册登录、上传衣物、保存搭配 → 关闭进程 → 同一库文件重启 → 重新登录仍能取到衣物与搭配
- 浏览器 E2E：已用 browser-skill 验证完整闭环（注册→上传→叠穿搭配→保存→推荐→载入搭配板），截图确认视觉正常

## 部署

- 前端：Vercel / Netlify，设置 `VITE_API_BASE` 指向后端公网地址
- 后端：Render / 云主机（Node ≥ 22.5 + pm2），本地/单机可用 SQLite，线上可切 `DB_DRIVER=mysql` 用云数据库；配置 `.env` 中的 DB、JWT 密钥与（可选）AI 变量；已有 MySQL 库升级执行 `backend/sql/migrate-2026-12-21-add-layout.sql`（新增 `outfit_items.layout_json` 列，新库直接用 `init.sql`）
- 环境变量模板见 `backend/.env.example`；`.gitignore` 已排除 `.env`、`node_modules`、`uploads/`

## Git 说明

本目录是**独立 Git 仓库**，不并入父目录仓库。
