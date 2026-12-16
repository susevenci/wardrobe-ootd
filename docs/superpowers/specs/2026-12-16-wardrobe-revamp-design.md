# 衣柜搭配系统改版（批量录入 · 整套合成图 · 本地持久化）— 设计文档

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-16 |
| 状态 | 待用户确认 |
| 范围 | `frontend/src`、`backend/src`、`backend/sql`、`start-dev.bat`、`README.md`、`.gitignore` |
| 关联 | ../specs/SPEC.md / ARCHITECTURE.md / API.md、2026-12-16-outfit-board-deck-design.md |

## 1. 意图和背后的原因

用户是项目的作者、主要使用者，也是课程答辩的演示者。目前对项目有三处不满：

1. **加衣服太累**：每次弹窗只能加一件，名称、部位、颜色、季节、场合、层级五个字段全靠手选。
2. **搭配看不出「整套穿在身上」的样子**：搭配板顶部是 2×2 四格拼贴（图二），像表单占位；用户希望至少达到图三那种「外套压着裤子、整套合成一张图」的整体感，但不要求 AI 真人试穿。
3. **本地开发数据留不住**：`start-dev.bat` 把后端固定成 `DB_DRIVER=memory`（内存仓储），一关进程，上传的衣物和搭配记录就被清空，每次都要重传。

本次改版要让录入省事、搭配「一眼是整套」、本地开发数据能持久保存。

## 2. 目标 / 非目标 / 反目标

**目标**

- G1 本地开发默认使用 SQLite 文件数据库，重启后用户、衣物、搭配、AI 设置都还在；MySQL 实现保留给线上部署。
- G2 衣柜支持「批量添加」：一次多选 / 拖入多张图片，进入审核台，逐件展示自动填好的标签；顶部可一键统一设置；确认后一次保存并显示进度。
- G3 自动标签采用混合模式：默认纯本地估算（文件名关键词 + 图片主色 + 宽高比，不花钱）；配置了 AI 后由多模态模型识别全部标签。
- G4 新增「设置」页：填写 base_url 与 API Key → 测试连接并从 `/models` 拉取可选模型 → 下拉选择模型（不手输模型名）→ 保存到后端；后端 `.env` 也可提供默认配置。
- G5 搭配板顶部与「我的搭配」列表展示「整套合成一张图」的穿搭图：在浏览器 Canvas 内自动去底裁剪并按穿法叠放（上装压住裤腰、鞋履在裤脚前、配饰在侧边），支持下载 PNG。

**非目标**

- 不做 AI 真人 / 人台试穿，不接图像生成模型（用户已确认最低要求是整套合成图）。
- 不做拖拽排序、不改叠穿层级模型、不改推荐规则。
- 「今日推荐」页本期不改（组件可复用，留待后续）。
- 不引入前端 UI 库、轮播库或新的前端 npm 依赖。

**反目标**

- 不破坏现有单件添加/编辑、衣柜筛选分页、叠穿层序、搭配保存/载入、规则推荐闭环。
- 不把 API Key 明文返回给浏览器、不写进日志或 README。
- 不因为未配置 AI 而阻塞任何核心流程：没有 Key 时批量添加、单品添加、搭配、合成图全部可用。
- 不改写、不重新上传用户的衣物原图；合成只在浏览器内存中进行。

## 3. 约束

- 前端 Vue 3 `<script setup>` + 纯 JS；后端 Node + Express；本机 Node v22.23.2。
- 使用 Node 内置 `node:sqlite`（`DatabaseSync`），零 npm 依赖（本机已验证可用）。需要 Node ≥ 22.5，启动会出现 ExperimentalWarning，不影响功能。
- 仓储接口契约以 `backend/src/repositories/memory.js` 的 20 个方法为准，`memory` / `mysql` / `sqlite` 三端保持一致；现有测试继续注入 memory 仓储。
- 现有表结构沿用：`users` / `garments` / `outfits` / `outfit_items`（主键、外键、索引）；新增 `ai_settings` 表。
- SQLite 文件路径默认 `backend/data/wardrobe.db`（可用 `SQLITE_PATH` 覆盖），加入 `.gitignore`。
- 上传目录仍为 `backend/uploads`（已有图片保留）。
- Canvas 读取像素要求图片可跨域：`img.crossOrigin = 'anonymous'`，后端 CORS 需放行前端来源（现有 `config.corsOrigin`，全局 `cors()` 已覆盖 `/uploads`）。失败时降级为「圆角卡片拼贴」模式。
- 单测栈：后端 Vitest + supertest；前端 Vitest + @vue/test-utils + jsdom（jsdom 无真实 Canvas 2D，合成逻辑抽纯函数测试）。

## 4. 实现方案（用户已选定）

### 4.1 数据持久化：SQLite 文件库

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 新增 SQLite 仓储（Node 内置 node:sqlite）** | 新增 `db/sqlite.js` + `repositories/sqlite.js`，首次启动自动建表；`start-dev.bat` 改 `DB_DRIVER=sqlite` | 零新依赖、免装 MySQL；数据落本地文件；保留 mysql 仓储供线上部署；有 ExperimentalWarning | **用户选定** |
| B. 本地装 MySQL | 安装并配置 MySQL，本地线上统一用 mysql | 最「正式」，但要装服务、配密码，本地开发门槛高 | 未采用 |
| C. JSON 文件落盘 | 改造内存仓储，变更时写 JSON 文件 | 改动小，但不是主流数据库，不满足课程要求 | 未采用 |

### 4.2 批量添加 + 自动标签

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 先审后存审核台** | 多选/拖入图片 → 列出每件自动填好的标签 → 顶部可统一设置 → 一次保存并显示进度 | 传错可当场改，最省心；多一步确认 | **用户选定** |
| B. 先存后改 | 选完多张直接按估算值存进衣柜，再去衣柜里逐件改 | 步骤最少，但容易存错、难撤销 | 未采用 |
| C. 拖文件夹整批导入 | 桌面端拖入文件夹整批导入 | 适合一次整理很多张，但与 A 交互重叠，先不做 | 未采用 |

自动标签按用户选定做**混合模式**：默认本地估算；可选 AI 由后端代理调用视觉模型（见 4.4）。

### 4.3 整套合成图

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 前端 Canvas 实时合成** | 浏览器里对每件衣服去底裁剪，再按穿法叠放成一张 3:4 整套图；搭配一改图就更新；可下载 PNG | 零新依赖、不花钱、响应即时，搭配板和列表都能复用；去底是启发式，复杂背景可能不干净（回退成圆角卡片叠放） | **用户选定** |
| B. 后端 sharp 生成封面图 | 保存搭配时后端生成封面 PNG 存 uploads | 多端一致，但多一个原生依赖、生成有延迟、改搭配要重存才有新图 | 未采用 |
| C. 只排版叠穿、不去底 | 直接用圆角裁切图片错落叠成海报 | 最稳，但离图三那种套装图差一些 | 未采用 |

### 4.4 AI 设置与调用

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 后端 .env 默认 + 前端设置页存后端（推荐，用户选定并补充）** | 后端代理调用模型（Key 不出后端）；设置页填 base_url / API Key → 测试连接拉取 `/models` 列表 → 下拉选模型 → 保存到后端（按用户存 `ai_settings` 表） | Key 不暴露；刷新/换浏览器仍在；优先级：用户设置 > .env > 未配置 | **用户选定** |
| B. 前端只存浏览器中 | Key 存 localStorage，浏览器直连模型 | 不经过后端，换设备就没了，还要处理跨域 | 未采用 |
| C. 暂不接 AI | 只做本地估算，留接口 | 最省事，但用户明确要混合模式 | 未采用 |

## 5. 详细规格

### 5.1 SQLite 持久化

**5.1.1 新增文件**

- `backend/src/db/sqlite.js`：
  - `openSqlite(dbPath)`：自动创建父目录 → `new DatabaseSync(dbPath)` → `PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;` → 执行建表 SQL（`CREATE TABLE IF NOT EXISTS`）。
- `backend/src/repositories/sqlite.js`：`createSqliteRepository(dbPath)`，按 `memory.js` 的接口实现全部方法，返回字段名与 MySQL 端一致。

**5.1.2 表结构（SQLite 方言，沿用现有核心表）**

- `users`：`id INTEGER PRIMARY KEY AUTOINCREMENT`、`username TEXT NOT NULL UNIQUE`、`email TEXT NOT NULL UNIQUE`、`password_hash TEXT NOT NULL`、`created_at TEXT NOT NULL DEFAULT (datetime('now'))`
- `garments`：`id`、`user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`、`name`、`image_url`、`slot`（CHECK 四值）、`color DEFAULT ''`、`season DEFAULT 'all'`、`occasion DEFAULT 'all'`、`layer DEFAULT 'na'`、`created_at`；索引 `idx_garments_user(user_id)`、`idx_garments_user_slot(user_id, slot)`、`idx_garments_filter(user_id, season, occasion)`
- `outfits`：同现有字段 + `idx_outfits_user(user_id)`
- `outfit_items`：`id`、`outfit_id`（FK CASCADE）、`garment_id`（FK CASCADE）、`slot`、`sort_order INTEGER NOT NULL DEFAULT 0`；索引 `idx_items_outfit(outfit_id)`、`idx_items_order(outfit_id, slot, sort_order)`
- `ai_settings`（新增）：`user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE`、`base_url TEXT NOT NULL`、`api_key TEXT NOT NULL`、`model TEXT NOT NULL`、`updated_at TEXT NOT NULL DEFAULT (datetime('now'))`

`listItems` 排序：`CASE slot WHEN 'top' THEN 0 WHEN 'bottom' THEN 1 WHEN 'shoes' THEN 2 ELSE 3 END, sort_order`。

**5.1.3 接入与配置**

- `backend/src/config.js`：新增 `db.sqlitePath`（环境变量 `SQLITE_PATH`，默认 `data/wardrobe.db`，相对路径按 backend 根目录解析）；`db.driver` 默认值从 `mysql` 改为 `sqlite`（不建 `.env` 也能直接存）。
- `backend/src/repositories/index.js`：`driver === 'sqlite'` 时返回 `createSqliteRepository()`；`memory` 仍保留给测试/临时演示。
- `backend/.env.example`：说明 `DB_DRIVER=sqlite`（本地默认）/ `mysql`（部署），补充 `SQLITE_PATH` 与 AI 变量。
- `backend/package.json` 的 `engines.node` 更新为 `>=22.5`（`node:sqlite` 所需下限）。
- `start-dev.bat`：`set DB_DRIVER=memory` 改为 `set DB_DRIVER=sqlite`，并把提示文案里的「内存存储，重启清空」改为「数据保存在 backend\data\wardrobe.db，重启不丢」；**注意保留原文件编码（GBK/UTF-8）不破坏中文**。
- `backend/sql/seed.js`：按 `DB_DRIVER` 分流，`sqlite` 下用 SQLite 仓储写入 demo 账号与 6 件示例衣物（MySQL 分支逻辑不变）。
- `backend/.gitignore`（根 `.gitignore`）：加入 `backend/data/`、`*.db`、`*.db-wal`、`*.db-shm`。

**5.1.4 测试**

- 新增 `backend/tests/sqlite-repository.test.js`：临时目录建库 → 用户/衣物/搭配/衣物项 CRUD + 外键级联 → 关闭连接后用同一路径重新打开，数据仍在（证明重启不丢）；筛选分页、排序与 memory 语义一致。
- 现有 31 个后端测试保持通过（继续用注入的 memory 仓储）。

### 5.2 衣柜批量添加

**5.2.1 入口与交互（`WardrobeView.vue`）**

- 头部按钮区：`[+ 添加衣服]`（现有单件弹窗）与 `[批量添加]`（新弹窗）。空状态引导按钮保留「上传第一件衣服」，旁边增加「批量添加」。
- 新增 `frontend/src/components/GarmentBatchForm.vue`，弹窗标题「批量添加衣服」，宽约 860px，移动端单列：

1. **选图区**：虚线拖拽区「把衣服图片拖到这里，或点击选择（可多选）」，隐藏 `<input type="file" multiple accept="image/*">`；提示每张 ≤5MB。支持追加图片。
2. **审核台**（选图后出现）：
   - 顶部「统一设置」工具栏：部位 / 颜色 / 季节 / 场合 / 层级 五个下拉（未选 = 不修改）+「应用到全部」按钮，把已选字段写入全部行。
   - 每行一张卡片：3:4 缩略图、名称输入框、五个紧凑下拉、状态徽标、移除按钮「×」。
   - 状态徽标：`本地估算` / `待确认`（部位是猜的）/ `AI 识别中…` / `AI 识别` / `AI 失败·本地估算` / `保存失败：原因`。
   - 选图后立即跑本地估算（同步填好全部字段）；若后端返回 AI 已配置，显示复选框「用 AI 识别标签」（默认勾选）：逐张调用识别接口（并发 2），返回后覆盖该行字段并更新徽标；失败保留本地估算。
   - 底部：`共 N 件` + `[取消]` + `[全部保存 (N)]`。
3. **保存**：逐件调用现有 `POST /api/garments`（并发 2，每件独立 FormData）；按钮显示进度「保存中 i/N」；全部成功后关闭弹窗、刷新衣柜列表（回到第 1 页）；失败件保留并标红，按钮变「重试失败项 (m)」。
4. 图片选入时即做客户端压缩：最长边超过 1600px 或体积超过 1.5MB 时缩到最长边 1600px、JPEG 质量 0.85（等比，白底填充），压缩失败则用原图；之后的预览、AI 识别和最终上传都使用同一份压缩结果。

**5.2.2 单件表单改进（`GarmentForm.vue`）**

- 选择图片后自动跑一次本地估算，只填充用户尚未手动改过的字段（记录 dirty 标记；编辑模式不改已有值）。
- AI 已配置时，图片下方出现「AI 识别标签」按钮：调用识别接口覆盖名称与五个标签，显示 loading / 成功 / 失败提示；未配置不显示。

**5.2.3 本地估算模块（`frontend/src/utils/garment-estimate.js`）**

- `cleanNameFromFile(fileName)`：去扩展名、去多余空白；为空时用「未命名衣物」。
- `guessSlotFromName(name)` → `{ slot, confident } | null`：中英文关键词优先级 鞋履（鞋/靴/shoe/boot/sneaker/sandal）> 配饰（包/帽/围巾/腰带领带/首饰/手表/眼镜/bag/hat/scarf/belt/watch/glasses）> 下装（裤/裙/jeans/pants/trousers/skirt/shorts）> 上装（衣/衫/T恤/外套/夹克/大衣/羽绒/卫衣/毛衣/针织/衬衫/吊带/背心/shirt/tee/jacket/coat/sweater/hoodie/cardigan/top）。
- `guessSeasonFromName(name)`：羽绒/棉服/毛呢/毛衣/毛领 → `winter`；短袖/T恤/吊带/背心/短裤/凉鞋 → `summer`；夹克/开衫/卫衣/风衣/针织 → `autumn`；无命中 → `all`。
- `guessLayerFromName(name, slot)`：上装且含 外套/夹克/大衣/羽绒/开衫/coat/jacket/cardigan → `outer`；上装且含 吊带/背心/T恤/打底 → `base`；其它 → `na`。
- `analyzeImage(file)`（Canvas，最长边压到 128px）：
  - `removeBackgroundMask(imageData)`：从四条边像素泛洪，颜色差（RGB 欧氏距离）≤ 容差（默认 28）且与四角参考色差 ≤ 60 的像素标为背景；背景占比 <4% 或 >90% 视为不可靠返回 `null`。
  - `classifyColor(imageData, mask)`：只对前景像素统计，按 HSV 分桶映射到现有 10 个 `COLORS`（用 `constants.js` 的 `colorChip` 色值作锚点，对黑/白/灰加明度保护：V<0.22 → 黑，低饱和且 V>0.85 → 白，低饱和其余 → 灰）；无前景或异常 → `other`。
  - `guessSlotFromShape(ratio)`：宽高比 > 1.25 → 倾向 `shoes`（confident=false）；否则无结论。
- `estimateGarment(file)` → `{ name, slot, slotConfident, color, season, occasion: 'all', layer }`：文件名关键词优先，其次形状弱推断，默认 `slot: 'top'` 且 `slotConfident: false`；任何一步异常都回退默认值，不阻塞选图。

**5.2.4 测试**

- `garment-estimate.spec.js`：文件名关键词（裤/鞋/包/外套等）、季节与层级、颜色分桶（构造纯色像素数据）、白底去背景遮罩判定。

### 5.3 AI 设置与识图

**5.3.1 后端配置（`.env.example` 新增）**

```
# AI 识图（可选，兼容 OpenAI 协议的多模态模型；不配则只用本地估算）
AI_BASE_URL=
AI_API_KEY=
AI_MODEL=
```

- `config.js` 增加 `ai: { baseUrl, apiKey, model }`。
- 生效配置解析：用户 `ai_settings` 行（base_url + api_key + model 齐全）优先；否则 `.env` 三项齐全则用 env；否则视为未配置。

**5.3.2 仓储新增方法（memory / mysql / sqlite 三端都实现）**

- `getAiSetting(userId)` → `{ user_id, base_url, api_key, model } | null`
- `saveAiSetting(userId, { base_url, api_key, model })`（存在则更新，不存在则插入）
- `deleteAiSetting(userId)`
- MySQL 的 `backend/sql/init.sql` 同步新增 `ai_settings` 表。

**5.3.3 后端接口 `/api/ai`（全部 `requireAuth`）**

- `GET /api/ai/settings` → `{ enabled, source: 'user'|'env'|'none', base_url, model, has_api_key, api_key_masked }`；Key 只返回掩码（如 `••••abcd`），不返回明文。
- `PUT /api/ai/settings` body `{ base_url, api_key?, model }`：校验 base_url 为 http/https、model 非空；`api_key` 留空则沿用该用户已有 Key（没有则沿用 env 的 Key，再没有则报错「缺少 API Key」）；保存后返回与 GET 相同结构。
- `DELETE /api/ai/settings`：删除用户配置，恢复 `.env` 默认。
- `POST /api/ai/test` body `{ base_url?, api_key?, model? }`（未传字段用已保存配置/env 补齐，便于「先测后存」）：
  - `GET {base_url}/models`，Header `Authorization: Bearer <key>`，超时 10s（base_url 去尾部 `/`）；兼容响应 `{ data: [{ id }] }`、`{ models: [...] }` 或数组；返回 `{ ok: true, models: ['id1', ...] }`（去重、按字母排序、最多 200 个）。
  - 失败给出可读原因：401 →「API Key 无效（401）」、404 →「地址不对，找不到 /models（404）」、超时 →「连接超时」。
- `POST /api/ai/recognize`（multer `uploadImage` 复用，字段名 `image`，≤5MB）：
  - 未配置 → 400「未配置 AI 识图，请先到设置页配置」。
  - 把图片转 base64 data URL，调用 `POST {base_url}/chat/completions`：`{ model, temperature: 0.2, messages: [system: 严格输出 JSON 的提示词, user: [{type:'text'}, {type:'image_url', image_url:{url:dataUrl}}]] }`，超时 30s。
  - 要求返回：`{"name":"简短中文名称","slot":"top|bottom|shoes|accessory","color":"white|black|gray|blue|beige|red|green|pink|brown|other","season":"spring|summer|autumn|winter|all","occasion":"casual|work|date|party|sport|all","layer":"base|regular|outer|na"}`。
  - 解析：先 `JSON.parse`，失败则截取第一个 `{...}` 块再解析；逐字段按白名单校验，非法值回退默认（slot `top`、color `other`、season/occasion `all`、layer `na`）；name 去首尾空白并截断 30 字。
  - 成功返回上述六个字段；上游错误 → 502「AI 识别失败：<原因>」。
- 新增文件：`services/ai.service.js`（fetch 可注入便于测试）、`controllers/ai.controller.js`、`routes/ai.routes.js`，在 `routes/index.js` 挂载。
- `frontend/src/api/http.js` 超时 15s，AI 识别可能超过：识别请求单独传 `timeout: 45000`（或在 ai api 模块里覆盖）。

**5.3.4 前端设置页**

- 新增路由 `/settings`（name `settings`，`requiresAuth`）；`App.vue` 登录后导航增加「设置」。
- 新增 `frontend/src/api/ai.js`：`getSettings` / `saveSettings` / `resetSettings` / `testConnection` / `recognize(formData)`。
- 新增 `views/SettingsView.vue`，卡片「AI 识图（可选）」：
  - 说明文案：批量/单件添加衣服时自动识别名称与标签；不配置也能用本地估算；兼容 OpenAI 接口格式（如豆包方舟、通义千问兼容模式、DeepSeek、OpenAI）。
  - 顶部状态：未配置（绿色提示可用本地估算）/ 已配置（来源：设置页 或 .env；显示掩码 Key 与当前模型）。
  - 表单：`Base URL` 输入框（placeholder 示例 `https://api.openai.com/v1`）、`API Key` 密码框（已保存时 placeholder 显示掩码，留空表示不修改）、按钮「测试连接并获取模型」→ 调 `/api/ai/test`（带当前输入值，Key 留空则用已保存值）→ 成功后显示「连接成功，共 N 个模型」并出现「模型」下拉选择框（选项来自返回列表，默认选中当前配置；当前模型不在列表中时保留为「当前模型（xxx）」选项），用户只选择不手输。
  - 按钮「保存设置」：需已选模型；保存后刷新状态；「恢复 .env 默认」在 `source === 'user'` 时显示（二次确认后调 DELETE）。
- 批量弹窗与单件表单用 `GET /api/ai/settings` 的 `enabled` 决定是否显示 AI 选项。

**5.3.5 测试**

- 后端 `backend/tests/ai.test.js`（注入 mock fetch）：test 成功拉取模型列表、401/超时/404 文案；recognize 正常 JSON、```json 代码块包裹、非法字段回退、未配置报错；settings 保存/掩码/留空沿用/删除用 memory 仓储走 API 闭环。
- 前端 `garment-batch` 组件测试（可选加分）：模拟估算与保存流程；`SettingsView` 测试：测试连接后出现模型下拉、保存调用参数（mock api 模块）。

### 5.4 整套合成图（前端 Canvas）

**5.4.1 接入点**

- 新增组件 `components/OutfitLookCanvas.vue`：props `{ board, width = 750, height = 1000 }`，渲染同比例 `<canvas>`；内部调用合成工具，加载中/失败显示占位；暴露 `toBlob()`。
- 改 `components/LookPreviewCard.vue`：用 `<OutfitLookCanvas :board="board" />` 取代 2×2 `.look-cell` 网格；保留右下「展开 N 件」胶囊（`expand-all`）；左下新增「下载整套图」（导出 PNG，如 `搭配-{名称}.png`，由父组件传 `name` prop，默认「我的搭配」）；层数 >1 的部位在卡片底部用 DOM 小徽标显示（如「上装 ×2 层」）；空搭配仍显示引导文案与占位。
- `views/OutfitView.vue`：给 `LookPreviewCard` 传 `name`。
- `views/OutfitListView.vue`：卡片预览区改为 `<OutfitLookCanvas :board="boardFromItems(o.items)" :width="360" :height="480" />`（去掉原先错位的 chip 堆叠）。
- `RecommendView.vue` 本期不改。

**5.4.2 合成工具（`frontend/src/utils/outfit-compose.js`，纯函数 + Canvas 封装）**

- `boardFromItems(items)`：按 `slot` 分组，组内按 `sort_order` 升序（缺省保持原顺序），得到 `{ top, bottom, shoes, accessory }`。
- `cutoutImage(img)` → `{ canvas, ok }`：画到 ≤512px 离屏 Canvas；用「边缘泛洪」去背景（容差 28，四角颜色相差大 / 背景占比 >90% 或 <4% 判不可靠 → `ok:false`）；保留前景，裁到前景包围盒（留 2px 边距）。
- `computeLookLayout(sizes, W, H)`（纯函数，返回每个部位的矩形 `{ x, y, w, h }`）：画布 750×1000（3:4），底色 `#f6f2ec`；
  - 配饰（可选，先画、最底层）：右上角区域 x 76%–96%，y 6%–28%，等比 contain；
  - 下装：水平居中，顶边 y=36%，最大宽 54%、最大高 52%，底边不越过 y=88%；
  - 上装：水平居中，顶边 y=6%，最大宽 60%、最大高 44%，后画，下摆压住下装腰部（叠合约 10% 画布高）；
  - 鞋履：水平居中，底边 y=97%，最大宽 46%、最大高 17%，在下装之后画（盖住裤脚一点）；
  - 全部等比 contain 且不越出画布；缺某部位不画，其余位置不变；多层部位只取 `outermost`（最外层）。
- `composeOutfit(board, { width, height, resolveUrl })`：
  1. 加载每部位最外层图片（`crossOrigin = 'anonymous'`）；加载失败的跳过。
  2. 去底成功用裁好的主体图；失败用「白边圆角卡片」模式（圆角 24px、白底、cover 裁切）画在所属区域，两种模式可混用。
  3. 绘制加柔和投影（`rgba(60,40,25,.16)`，blur 18，offsetY 10）。
  4. `getImageData` 抛 `SecurityError`（CORS 未放行）→ 整张降级为卡片拼贴模式；`toBlob` 不可用时隐藏下载。
- 组件内渲染：watch board 签名（各部位最外层 id + image_url + 层数）防抖 60ms 重合成；用递增 token 丢弃过期结果；列表页用模块级缓存（签名 + 尺寸为 key，上限 30 条）避免重复计算。

**5.4.3 测试**

- `outfit-compose.spec.js`：`boardFromItems` 分组与排序；`computeLookLayout` 叠放关系（上装底边 > 下装顶边、鞋在下装下方、所有矩形在画布内、缺部位不报错）。
- `look-preview-card.spec.js` 改写：stub 掉 `OutfitLookCanvas` 或 mock canvas，验证展开按钮、下载按钮、层数徽标、空态文案。
- 现有其余测试保持通过。

## 6. 用户已确定的要求（原样遵循）

- 衣柜要批量添加衣服，不要再一件一件来。
- 自动标签：混合模式——默认本地估算不花钱，AI 可选。
- AI 配置：后端 `.env` 可配；同时前端新增设置页，可填 base_url 与 API Key，点「测试连接」拉取可选模型并用下拉选择（不手输模型名），与后端互通、保存在后端。
- 整套搭配要合成一张完整穿搭图（上装压裤腰、鞋在裤脚前、配饰在侧边），不做真人试穿。
- 本地启动即持久：换 SQLite 文件库，重启数据还在。

## 7. 留给建造者的决定（文档已先定，可复查）

- SQLite 用 Node 内置 `node:sqlite` 而不是 `better-sqlite3`（零依赖，本机已验证）。
- `config.js` 的 `DB_DRIVER` 默认改为 `sqlite`（没有 `.env` 也能持久）；MySQL 仍可用于部署。
- AI 设置按用户存 `ai_settings` 表；优先级 用户配置 > `.env`。
- 批量保存复用现有 `POST /api/garments` 逐件提交（并发 2），不新增批量接口。
- 上传前客户端压缩（最长边 1600px、JPEG 0.85）以适配 5MB 限制并加快批量上传。
- 合成图中每部位只展示最外层，层数用 DOM 徽标表达，不画在图上。
- 「今日推荐」页本期不接入合成图。

## 8. 验收清单

- [ ] 启动本地服务 → 注册、上传衣物、保存搭配 → 关闭后重启 → 账号、衣物（含图片）、搭配、AI 设置都还在。
- [ ] 后端 `npm test` 全绿（原 31 个 + 新增 sqlite / ai 测试）；前端 `npm run test:unit -- --run` 全绿；`npm run build` 通过。
- [ ] 批量添加：一次选 5 张图 → 自动填好名称/主色/部位/季节等 → 统一设置一键改全部 → 全部保存 → 衣柜出现 5 件。
- [ ] 设置页：填 base_url + Key → 测试连接 → 下拉选模型 → 保存 → 刷新仍在；未配置时批量弹窗不显示 AI 开关、本地估算可用。
- [ ] 搭配板：选上装+下装+鞋+配饰 → 顶部一张叠好的整套图（上装压裤腰、鞋在裤脚前），更换衣物实时更新，可下载 PNG；「我的搭配」卡片同样显示整套图。
- [ ] 原有功能回归：单件添加/编辑/删除、筛选分页、叠穿层序、保存/载入搭配、规则推荐。

## 9. 文档更新

实施完成后同步更新 `README.md`（启动方式、SQLite 数据位置、AI 配置）、`docs/specs/SPEC.md`、`docs/specs/API.md`（`/api/ai/*`）、`backend/.env.example`。