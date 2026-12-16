# 衣柜改版（SQLite 持久化 · 批量录入 · 整套合成图 · AI 设置）实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 subagent-driven-development（推荐）或 executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 修掉衣柜项目三个痛点——本地重启丢数据、加衣服只能一件件手选标签、搭配只是四格拼贴；同时加一个可选的 AI 识图设置页。

**架构：** 后端新增基于 Node 内置 `node:sqlite` 的仓储并设为默认驱动（保留 mysql/memory）；新增 `/api/ai/*` 代理 AI 设置与视觉识别。前端新增设置页、批量添加审核台（本地估算 + 可选 AI）、基于 Canvas 的整套穿搭合成图组件。

**技术栈：** Vue 3 `<script setup>` + Vite + Pinia（已有）；Node 22 + Express + `node:sqlite`（新增，零依赖）；Vitest + @vue/test-utils + jsdom。

**规格：** `docs/superpowers/specs/2026-12-16-wardrobe-revamp-design.md`（计划的论证依据来自规格，实现前请同时阅读）

## 全局约束

- 前端纯 JS、Vue 3 `<script setup>`，不新增前端 npm 依赖；后端不新增 npm 依赖（`node:sqlite` 是 Node 内置）。
- 仓储接口以 `backend/src/repositories/memory.js` 的方法为准，`memory` / `mysql` / `sqlite` 三端方法名与返回字段名一致。
- SQLite 文件默认 `backend/data/wardrobe.db`（`SQLITE_PATH` 可覆盖），要被 `.gitignore` 忽略；上传目录仍是 `backend/uploads`。
- API Key 不得明文返回给浏览器（只返回掩码 `••••` + 末 4 位），不得写进日志或 README。
- 未配置 AI 时所有核心功能（单件添加、批量添加本地估算、搭配、合成图）必须可用。
- 所有提示文案与错误信息用中文。
- 每个任务遵循 TDD：先写失败的测试、跑它确认失败、再写最少实现、跑全量测试、提交。
- 测试命令：后端在 `backend/` 下 `npm test`；前端在 `frontend/` 下 `npm run test:unit -- --run`；构建 `npm run build`。

## 审查重点（Review Focus）

- **非图片 / 损坏 / 超大的文件**进入批量添加：非图片应被忽略，解码或压缩失败应回退原文件并继续，不能卡死弹窗。
- **浏览器无法读取图片像素（CORS 导致 canvas tainted）**：合成图应降级为圆角卡片拼贴而不是抛错白屏；下载不可用时不报错。
- **AI 上游异常**（返回代码块包裹的 JSON、非 JSON、字段不在白名单、401、超时）：后端要回退默认值并给出可读错误；前端批量里单件识别失败保留本地估算、不阻塞保存。
- **数据持久化边界**：关闭重开 SQLite 数据库数据仍在；删除被搭配引用的衣物后搭配项级联删除；重复启动建表不报错。
- **批量里混合多张图 / 重复添加**：每行状态互相独立，失败项可重试，已成功的不会被重复创建。

---

### Task 1: SQLite 持久化（仓储 + 配置 + 本地启动脚本）

**文件：**
- 创建：`backend/src/db/sqlite.js`
- 创建：`backend/src/repositories/sqlite.js`
- 创建：`backend/tests/sqlite-repository.test.js`
- 修改：`backend/src/config.js`
- 修改：`backend/src/repositories/index.js`
- 修改：`backend/package.json`（`engines.node` → `>=22.5`）
- 修改：`backend/.env.example`（`DB_DRIVER=sqlite` 说明 + `SQLITE_PATH`）
- 修改：`.gitignore`（加入 `backend/data/`、`*.db`、`*.db-wal`、`*.db-shm`）
- 修改：`start-dev.bat`（`set DB_DRIVER=memory` → `sqlite`，并更新提示文案；保持原文件编码）
- 修改：`backend/sql/seed.js`（按 `config.db.driver` 分流，sqlite 分支用仓储写入 demo 数据）

**接口：**
- `backend/src/db/sqlite.js` 导出 `openSqlite(dbPath)` → 已执行建表 SQL 的 `DatabaseSync` 实例（自动建父目录，`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;`）。
- `backend/src/repositories/sqlite.js` 导出 `createSqliteRepository(dbPath = config.db.sqlitePath)` → 与 `memory.js` 完全同名的 async 方法集合 + `close()`。
- `backend/src/config.js` 新增 `db.sqlitePath`（绝对路径，默认 `<backend>/data/wardrobe.db`）；`db.driver` 默认值改为 `'sqlite'`。
- SQLite 表（`CREATE TABLE IF NOT EXISTS`）：`users`、`garments`、`outfits`、`outfit_items`（字段/索引与 `sql/init.sql` 对齐，FK `ON DELETE CASCADE`，`created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))`），以及为 Task 2 预留的 `ai_settings(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, base_url TEXT NOT NULL, api_key TEXT NOT NULL, model TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))`。
- `listGarments` 排序 `ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`；`listOutfits` 同；`listItems` 排序 `CASE slot WHEN 'top' THEN 0 WHEN 'bottom' THEN 1 WHEN 'shoes' THEN 2 ELSE 3 END, sort_order`；`listGarments` 的 season 过滤为 `(season = ? OR season = 'all')`，occasion 同理，keyword 用 `LIKE` 不区分大小写（SQLite `LIKE` 对 ASCII 不区分）。

- [ ] **步骤 1：编写失败的测试** — `backend/tests/sqlite-repository.test.js`

每个测试用 `fs.mkdtempSync(path.join(os.tmpdir(), 'wardrobe-sqlite-'))` 建临时目录，`afterEach` 关闭并 `rmSync(dir, { recursive: true, force: true })`。断言至少包含：

```js
it('用户：创建后可按用户名/邮箱/id/账号查到', ...) // createUser → findUserByUsername/findUserByEmail/findUserById/findUserByAccount
it('衣物：CRUD + 筛选分页语义与 memory 一致', ...) // 建 3 件（含 season: 'all'），按 season 筛选包含 all；pageSize=2 第 2 页 1 条；keyword 不区分大小写；删除后列表 total 减一
it('删除衣物会级联删除搭配项', ...) // createOutfit → replaceItems([{garment_id, slot:'top', sort_order:0}]) → deleteGarment → listItems 为空
it('搭配：层级排序按 top/bottom/shoes/accessory 再 sort_order', ...)
it('持久化：关闭后重新打开同一个文件，用户与衣物仍在', ...) // repo.close() → createSqliteRepository(dbPath) → findUserById / findGarment 命中
it('重复打开同一数据库不会因建表报错', ...)
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd backend && npx vitest run tests/sqlite-repository.test.js`
预期：FAIL，报错找不到 `../src/repositories/sqlite.js`。

- [ ] **步骤 3：实现 `backend/src/db/sqlite.js` 与 `backend/src/repositories/sqlite.js`**

- `db/sqlite.js`：`mkdirSync(dirname(dbPath), { recursive: true })` → `new DatabaseSync(dbPath)` → exec PRAGMA 与建表 SQL。
- `repositories/sqlite.js`：用 `db.prepare(...).all/get/run` 实现全部方法；`run()` 的 `lastInsertRowid` 用 `Number()` 转数字、`changes` 作为删除返回值；`updateGarment` 只有传了 patch 字段才拼 SET，否则返回 `findGarment`。

- [ ] **步骤 4：修改 `config.js`、`repositories/index.js`、`package.json`、`.env.example`、`.gitignore`**

- `config.js`：用 `fileURLToPath(import.meta.url)` 求 backend 根目录；`sqlitePath = process.env.SQLITE_PATH ? path.resolve(backendRoot, process.env.SQLITE_PATH) : path.join(backendRoot, 'data', 'wardrobe.db')`；`driver: process.env.DB_DRIVER || 'sqlite'`。
- `repositories/index.js`：`memory` → memory；`sqlite` → `createSqliteRepository(config.db.sqlitePath)`；其它 → mysql。
- `package.json`：`engines.node` 改 `>=22.5`。

- [ ] **步骤 5：修改 `start-dev.bat`、`backend/sql/seed.js`**

- `start-dev.bat`：只替换 ASCII 片段 `set DB_DRIVER=memory&& npm run dev` → `set DB_DRIVER=sqlite&& npm run dev`（先确认文件编码，用对应编码写回，中文提示保持可读）；把「重启清空」相关提示改成「数据保存在 backend\data\wardrobe.db，重启不丢」。
- `seed.js`：开头按 `config.db.driver === 'sqlite'` 走 sqlite 仓储分支：查找/创建 `demo` 用户（bcrypt hash，密码 `demo1234`），没有衣物时写入原有 6 件示例数据（字段照抄现有数组），最后 `repo.close()`；mysql 分支保留原逻辑。

- [ ] **步骤 6：运行测试验证通过**

运行：`cd backend && npm test`
预期：全部通过（原 31 个 + 新增 6 个）。

- [ ] **步骤 7：Commit**

```bash
git add backend/src/db/sqlite.js backend/src/repositories/sqlite.js backend/src/config.js backend/src/repositories/index.js backend/package.json backend/.env.example .gitignore start-dev.bat backend/sql/seed.js backend/tests/sqlite-repository.test.js
git commit -m "feat(backend): 新增 SQLite 仓储并设为本地默认驱动，重启数据不丢"
```

---

### Task 2: 后端 AI 设置与识图接口 `/api/ai/*`

**文件：**
- 修改：`backend/src/config.js`（新增 `ai: { baseUrl, apiKey, model }`，来自 `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL`）
- 修改：`backend/src/repositories/memory.js`、`mysql.js`、`sqlite.js`（新增 `getAiSetting` / `saveAiSetting` / `deleteAiSetting`）
- 修改：`backend/sql/init.sql`（新增 `ai_settings` 表）
- 修改：`backend/src/app.js` 与 `backend/src/routes/index.js`（`createApp({ repository, saveImage, aiFetch })` 把 `aiFetch` 传到 AI 路由，便于测试注入）
- 创建：`backend/src/services/ai.service.js`
- 创建：`backend/src/controllers/ai.controller.js`
- 创建：`backend/src/routes/ai.routes.js`
- 创建：`backend/tests/ai.test.js`

**接口：**
- `createAiService(repo, { env = config.ai, fetchImpl = (...a) => fetch(...a) } = {})` 返回：
  - `getSettings(userId)` → `{ enabled, source: 'user'|'env'|'none', base_url, model, has_api_key, api_key_masked }`
  - `saveSettings(userId, { base_url, api_key?, model })` → 同上结构
  - `resetSettings(userId)` → 删除用户行后的同结构
  - `testConnection(userId, { base_url?, api_key?, model? })` → `{ ok: true, models: string[] }`（去重、字母排序、最多 200）
  - `recognize(userId, file)` → `{ name, slot, color, season, occasion, layer }`
- 生效配置优先级：用户 `ai_settings` 行三项齐全 > `env` 三项齐全 > 未配置。
- 路由（全部 `requireAuth`）：`GET /api/ai/settings`、`PUT /api/ai/settings`、`DELETE /api/ai/settings`、`POST /api/ai/test`、`POST /api/ai/recognize`（`uploadImage` 中间件，字段 `image`）。
- 掩码：`maskKey(key)`：长度 ≤4 → `'••••'`，否则 `'••••' + key.slice(-4)`；响应里不包含 `api_key` 原文。
- `PUT` 校验：base_url 必须以 `http://` 或 `https://` 开头（去掉尾部 `/`），model 非空；`api_key` 为空时依次沿用已有用户 Key → env Key，都没有报 400「缺少 API Key」。
- `/test`：`GET {base_url}/models`，Header `Authorization: Bearer <key>`，超时 10s（`AbortSignal.timeout(10000)`）；响应兼容数组 / `{ data: [{ id }] }` / `{ models: [...] }`。错误映射为 400：401/403 →「API Key 无效（状态码）」、404 →「地址不对，找不到 /models（404）」、超时（`err.name === 'TimeoutError' || err.name === 'AbortError'`）→「连接超时，请检查 Base URL 或网络」、其它 →「连接失败（状态码或原因）」。
- `/recognize`：file 缺失 → 400「缺少图片」；未配置 → 400「未配置 AI 识图，请先到设置页配置」；调用 `POST {base_url}/chat/completions`，body `{ model, temperature: 0.2, messages: [system 提示词, user: [{type:'text',text:'识别这件衣服的标签'}, {type:'image_url',image_url:{url:`data:${mimetype};base64,...`}}]] }`，超时 30s；解析 `choices[0].message.content`（若为数组则拼接 text 部分）→ 先 `JSON.parse`，失败则截取首个 `{` 到最后一个 `}` 再解析；字段白名单外回退：`slot:'top'`、`color:'other'`、`season:'all'`、`occasion:'all'`、`layer:'na'`、`name:''`（去空白截断 30 字）。上游 `!res.ok` 或解析失败 → `AppError(502, 'AI 识别失败：…', 502)`。
- 提示词要求模型只输出 JSON：`{"name":"简短中文名称","slot":"top|bottom|shoes|accessory","color":"white|black|gray|blue|beige|red|green|pink|brown|other","season":"spring|summer|autumn|winter|all","occasion":"casual|work|date|party|sport|all","layer":"base|regular|outer|na"}`。
- 仓储方法（三端）：`getAiSetting(userId)` → 行或 null；`saveAiSetting(userId, { base_url, api_key, model })` 存在则更新；`deleteAiSetting(userId)` 返回删除条数。memory 仓储新增 `state.aiSettings = []` 并在 `_reset()` 清空。

- [ ] **步骤 1：编写失败的测试** — `backend/tests/ai.test.js`

用 memory 仓储 + `createApp({ repository, saveImage, aiFetch: mockFetch })`；注册登录拿 token；每个测试先把 `config.ai` 三项清空再按需赋值。用例：

```js
it('初始 GET /api/ai/settings 返回未配置', ...) // enabled false, source 'none'
it('PUT 保存设置：返回掩码 Key 不含明文，GET 仍可读到', ...) // api_key_masked === '••••1234'，res.body.data.api_key === undefined
it('PUT 留空 api_key 时沿用已保存的 Key', ...) // 第二次 PUT 不传 api_key，json 里仍 enabled: true
it('PUT 非法 base_url 或空 model 返回 400', ...)
it('DELETE 恢复为 .env / 未配置', ...)
it('POST /api/ai/test 成功拉取模型列表：去重排序', ...) // mockFetch 断言 URL 为 `${base}/models`、Authorization 为 `Bearer k`；返回 { data: [{id:'m2'},{id:'m1'},{id:'m1'}] } → ['m1','m2']
it('POST /api/ai/test 401 与 404 给出可读原因', ...) // message 分别包含 'API Key 无效'、'地址不对'
it('POST /api/ai/test 超时给出连接超时', ...) // mockFetch reject Object.assign(new Error('timeout'), { name: 'TimeoutError' })
it('POST /api/ai/recognize 未配置返回 400', ...)
it('POST /api/ai/recognize 解析代码块包裹的 JSON 并校验字段', ...) // content 为 "```json\n{...}\n```"
it('POST /api/ai/recognize 非法字段回退默认值', ...) // slot: 'hat', color: 123 → slot 'top', color 'other'
it('POST /api/ai/recognize 上游返回非 JSON 内容返回 502', ...)
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd backend && npx vitest run tests/ai.test.js`
预期：FAIL（404 接口不存在 / 找不到 `ai.service.js`）。

- [ ] **步骤 3：实现仓储方法、`ai.service.js`、`ai.controller.js`、`ai.routes.js` 并挂载**

- `config.js` 加 `ai` 段；`init.sql` 末尾加 `ai_settings` 表；`app.js` 把 `aiFetch` 透传给 `mountRoutes(app, repo, saveImage, { aiFetch })`。
- `routes/index.js`：`mountAiRoutes(app, repo, opts)`。
- 错误对象用现有 `AppError` / `badRequest`；控制器用 `asyncHandler` 包所有方法，统一返回 `{ code: 0, message: 'ok', data }`。

- [ ] **步骤 4：运行测试验证通过 + 全量后端测试**

运行：`cd backend && npm test`
预期：全部通过（含原 31 个与 Task 1 新增）。

- [ ] **步骤 5：Commit**

```bash
git add backend/src backend/sql/init.sql backend/tests/ai.test.js
git commit -m "feat(backend): 新增 AI 设置与识图代理接口 /api/ai/*"
```

---

### Task 3: 前端 AI API 模块与设置页

**文件：**
- 创建：`frontend/src/api/ai.js`
- 创建：`frontend/src/views/SettingsView.vue`
- 修改：`frontend/src/router/index.js`（新增 `/settings`，`requiresAuth: true`）
- 修改：`frontend/src/App.vue`（登录后导航加「设置」链接到 `/settings`）
- 创建：`frontend/src/__tests__/settings-view.spec.js`

**接口：**
- `aiApi = { getSettings(), saveSettings({base_url, api_key, model}), resetSettings(), testConnection({base_url, api_key}), recognize(formData) }`；`recognize` 用 `http.post('/ai/recognize', formData, { headers: {'Content-Type':'multipart/form-data'}, timeout: 45000 })`；`testConnection` timeout 15000。
- `SettingsView.vue` 结构：
  - 顶部状态条（`data-testid="ai-status"`）：未配置 →「未配置：批量添加时会用本地估算，不影响使用」；已配置 →「已配置（来源：设置页 / .env）：模型 xxx，Key ••••abcd」。
  - 表单：Base URL 输入框（`placeholder="https://api.openai.com/v1"`）、API Key 密码框（已保存时 placeholder = `${api_key_masked}（留空不修改）`）、按钮「测试连接并获取模型」。
  - 测试成功后显示提示「连接成功，共 N 个模型」和模型下拉框（`<select>` 选项来自返回的 `models`；若当前 `form.model` 不在列表里追加一项「`{model}（当前）`」并保持选中）。
  - 按钮「保存设置」：校验 Base URL 非空、已选模型、未保存过 Key 时 API Key 必填；调 `saveSettings({ base_url: form.base_url.trim(), api_key: form.api_key.trim() || undefined, model: form.model })`，成功后清空 api_key 输入框、刷新状态条并提示「已保存」。
  - 当 `saved.source === 'user'` 时显示「恢复 .env 默认」按钮：`confirm()` 后调 `resetSettings()`。
  - onMounted 调 `getSettings()`，用返回的 `base_url`、`model` 初始化表单。

- [ ] **步骤 1：编写失败的测试** — `frontend/src/__tests__/settings-view.spec.js`

`vi.mock('@/api/ai', () => ({ aiApi: { getSettings: vi.fn(), saveSettings: vi.fn(), resetSettings: vi.fn(), testConnection: vi.fn(), recognize: vi.fn() } }))`。用例：

```js
it('挂载后显示未配置状态', ...) // getSettings 返回 { data: { enabled: false, source: 'none', has_api_key: false, base_url: '', model: '' } }
it('测试连接成功后出现模型下拉并选中第一个模型', ...) // 填 base_url + api_key → 点测试 → testConnection 收到去空格后的参数 → 下拉有 m1/m2
it('保存设置提交 base_url/key/选中的模型并提示已保存', ...) // 选 m2 → 点保存 → saveSettings 收到 { base_url, api_key, model: 'm2' }；出现「已保存」
it('已保存用户配置时显示恢复 .env 默认并可调用 resetSettings', ...)
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npx vitest run src/__tests__/settings-view.spec.js`
预期：FAIL，找不到 `@/views/SettingsView.vue`。

- [ ] **步骤 3：实现 api、页面、路由与导航**

- 页面样式沿用现有设计变量（`--brand`、`--surface`、`--line` 等），卡片式布局，窄屏单列。
- 保存按钮在 `saving` 时禁用，测试按钮在 `testing` 时禁用。

- [ ] **步骤 4：运行测试验证通过 + 全量前端测试**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/api/ai.js frontend/src/views/SettingsView.vue frontend/src/router/index.js frontend/src/App.vue frontend/src/__tests__/settings-view.spec.js
git commit -m "feat(frontend): 新增 AI 设置页（测试连接拉取模型下拉选择并保存到后端）"
```

---

### Task 4: 本地标签估算与图片压缩工具

**文件：**
- 创建：`frontend/src/utils/garment-estimate.js`
- 创建：`frontend/src/utils/image-compress.js`
- 创建：`frontend/src/__tests__/garment-estimate.spec.js`
- 创建：`frontend/src/__tests__/image-compress.spec.js`

**接口：**
- `garment-estimate.js` 导出：
  - `cleanNameFromFile(fileName)` → string（去扩展名、trim；空则 `'未命名衣物'`）
  - `guessSlotFromName(name)` → `{ slot, confident: true } | null`；关键词优先级 鞋履 > 配饰 > 下装 > 上装：
    - shoes：`鞋|靴|sneaker|shoe|boot|sandal`
    - accessory：`包|帽|围巾|腰带|皮带|领带|首饰|项链|戒指|手表|眼镜|bag|hat|scarf|belt|watch|glasses`
    - bottom：`裤|裙|jeans|pants|trousers|skirt|shorts`
    - top：`衣|衫|T恤|外套|夹克|大衣|羽绒|卫衣|毛衣|针织|衬衫|吊带|背心|shirt|tee|jacket|coat|sweater|hoodie|cardigan|top`
  - `guessSeasonFromName(name)` → `'winter' | 'summer' | 'autumn' | 'all'`：`羽绒|棉服|毛呢|毛衣|毛领` → winter；`短袖|T恤|吊带|背心|短裤|凉鞋` → summer；`夹克|开衫|卫衣|风衣|针织` → autumn；否则 `'all'`。
  - `guessLayerFromName(name, slot)` → 上装且含 `外套|夹克|大衣|羽绒|开衫|coat|jacket|cardigan` → `'outer'`；上装且含 `吊带|背心|T恤|打底` → `'base'`；否则 `'na'`。
  - `removeBackgroundMask(width, height, rgba, tolerance = 28)` → `Uint8Array | null`（1=背景）：四角两两最大 RGB 欧氏距离 > 40 → null；四角均值作参考色；从边框像素泛洪，像素满足「与已标记邻像素距离 ≤ tolerance 且与参考色距离 ≤ 60」标背景；背景占比 >0.9 或 <0.04 → null。
  - `classifyColor(rgba, mask)` → `COLORS` 之一：只看前景像素（mask 为 null 时看全部），HSV 分桶：`v < 0.2` → black；`s < 0.12` → `v > 0.86 ? white : gray`；色相 `h < 10 || h >= 355` → red；`10 ≤ h < 25` → brown；`25 ≤ h < 65` → `v >= 0.62 ? beige : brown`；`65 ≤ h < 170` → green；`170 ≤ h < 265` → blue；`265 ≤ h < 290` → blue；`290 ≤ h < 355` → pink；取像素数最多的桶，无前景 → `'other'`。
  - `guessSlotFromShape(ratio)` → `ratio > 1.25 ? { slot: 'shoes', confident: false } : null`。
  - `async estimateGarment(file)` → `{ name, slot, slotConfident, color, season, occasion: 'all', layer }`：用 `Image` + `URL.createObjectURL` 加载 → 画到最长边 128px 的 canvas → `getImageData` → mask + classifyColor → 结合文件名关键词与形状（文件名命中优先，其次形状，默认 `slot:'top', slotConfident:false`）；任何异常回退 `{ name: cleanNameFromFile(file?.name || ''), slot: 'top', slotConfident: false, color: 'other', season: 'all', occasion: 'all', layer: 'na' }`。
- `image-compress.js` 导出 `async compressImageFile(file, { maxSide = 1600, maxBytes = 1.5 * 1024 * 1024, quality = 0.85 } = {})`：非图片或无法加载 → 返回原 file；图片最长边 ≤ maxSide 且 `file.size <= maxBytes` → 返回原 file；否则按比例缩到最长边 maxSide 画到 canvas → `toBlob('image/jpeg', quality)` → `new File([blob], 换 .jpg 后缀, { type: 'image/jpeg' })`；任何异常返回原 file。

- [ ] **步骤 1：编写失败的测试**

`garment-estimate.spec.js`：
```js
it('cleanNameFromFile 去掉扩展名并回退未命名衣物', ...) // '灰色针织开衫.jpg' → '灰色针织开衫'；'' → '未命名衣物'
it('文件名关键词优先识别部位', ...) // '黑色皮鞋.png' → shoes（虽然含 皮）；'灰色西裤.jpg' → bottom；'黑色包.jpg' → accessory；'白色T恤.jpg' → top
it('季节与层级按关键词推断', ...) // '短袖T恤.png' → season 'summer'、layer 'base'；'毛领外套.jpg' → season 'winter'、layer 'outer'；'牛仔裤.jpg' → season 'all'
it('classifyColor 按 HSV 分桶到现有颜色常量', ...) // 纯红→red、蓝→blue、深棕(101,67,33)→brown、米色(216,195,165)→beige、粉(217,143,160)→pink、绿(111,135,101)→green、黑→black、白→white、灰→gray；无前景→other
it('removeBackgroundMask 识别白底并返回前景包围盒', ...) // 20×20 白底中央 6×6 黑块：mask 非空、角标为背景、中心为前景
it('四角颜色差异大的复杂背景判为不可靠', ...) // null
it('宽高比明显偏宽时倾向鞋履但不标记 confident', ...) // ratio 1.6 → { slot: 'shoes', confident: false }
```

`image-compress.spec.js`：
```js
it('非图片文件原样返回', ...)
it('图片解码失败时原样返回而不是抛错', ...) // stub global.Image 触发 onerror
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npx vitest run src/__tests__/garment-estimate.spec.js src/__tests__/image-compress.spec.js`
预期：FAIL，找不到工具模块。

- [ ] **步骤 3：实现两个工具模块**

注意：`estimateGarment` / `compressImageFile` 中 `URL.createObjectURL` 不存在时（jsdom）要能安全回退；canvas `getContext` 返回 null 时也要回退默认值。

- [ ] **步骤 4：运行测试验证通过 + 全量前端测试**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/utils/garment-estimate.js frontend/src/utils/image-compress.js frontend/src/__tests__/garment-estimate.spec.js frontend/src/__tests__/image-compress.spec.js
git commit -m "feat(frontend): 本地标签估算与图片压缩工具"
```

---

### Task 5: 批量添加审核台 + 单件表单自动估算/AI 按钮 + 衣柜入口

**文件：**
- 创建：`frontend/src/components/GarmentBatchForm.vue`
- 修改：`frontend/src/components/GarmentForm.vue`
- 修改：`frontend/src/views/WardrobeView.vue`
- 创建：`frontend/src/__tests__/garment-batch-form.spec.js`

**接口：**
- `GarmentBatchForm.vue`：emits `['saved', 'cancel']`。状态：
  - `rows` 每行 `{ key, file, preview, name, slot, color, season, occasion, layer, slotConfident, status, error, edited: { name, slot, color, season, occasion, layer } }`；`status` ∈ `'local' | 'ai-pending' | 'ai' | 'ai-failed' | 'saving' | 'error' | 'saved'`。
  - `bulk`（部位/颜色/季节/场合/层级，默认空 = 不改）＋「应用到全部」：把非空字段写入所有行并把该字段的 `edited` 置 true。
  - 选图：`input[type=file][multiple][accept=image/*]` 或拖拽；只接受 `file.type.startsWith('image/')`（非图片忽略）；每张图先 `compressImageFile` 再 `estimateGarment(compressed)` 填字段（`status: 'local'`；`slotConfident === false` 时显示「待确认」徽标）。
  - AI：onMounted 调 `aiApi.getSettings()` 的 `enabled` 决定是否显示复选框「用 AI 识别标签」（默认勾选）；`aiEnabled` 且 `aiAvailable` 时对新加入的行排队（并发 2）调 `aiApi.recognize(fd)`（字段名 `image`，用压缩后的 file）；成功覆盖 `edited[field]` 为 false 的字段并把 `status` 改为 `'ai'`；失败改 `'ai-failed'`（保留本地估算）。模板中文案：`'本地估算' / 'AI 识别中…' / 'AI 识别' / 'AI 失败·本地估算' / '待确认' / '保存失败：<原因>'`。
  - 保存：按钮文案 `saving ? '保存中 i/N' : 待保存 0 ? '已全部保存' : '全部保存 (m)'`（有失败项时用「重试失败项 (m)」）；逐件调 `garmentsApi.create(fd)`（`name` 为空用「未命名衣物」，字段全部 append，图片 append `image`），并发 2；单件成功 `status: 'saved'`，失败 `status: 'error'`、`error: e.message`；全部（或重试后）无 `pending` 时 `emit('saved')`。
  - 模板：`.batch-dropzone`（未选图）或拖拽区常驻；`.batch-toolbar`（统一设置 5 个 `<select>` + 应用到全部按钮 + 继续添加图片 + AI 复选框）；`.batch-row`（缩略图、名称 input、5 个 select、状态徽标、移除按钮）；底部 `.batch-footer`（共 N 件 + 取消 + 保存）。
- `GarmentForm.vue` 修改：
  - 选图后：`image.value = await compressImageFile(file)`，预览用 objectURL（不可用时为空字符串）；`estimateGarment(image.value)` 后只填未被用户改过的字段（新增 `touched` 集合，watch `props.garment` 时清空；input/change 时把字段加入 `touched`）。
  - AI：创建时 `aiApi.getSettings()` 若 `enabled`，在图片下方显示「AI 识别标签」按钮（仅当 `image.value` 存在时可用）；点击调 `aiApi.recognize(fd)`，全覆盖名称与五字段并加 `touched`；有 loading 与成功/失败文案。
- `WardrobeView.vue` 修改：头部按钮组成 `[+ 添加衣服]` + `[批量添加]`；新增 `showBatch` 状态与批量弹窗（`.modal-card.wide` 宽 900px）渲染 `<GarmentBatchForm @saved="onBatchSaved" @cancel="closeBatch" />`；`onBatchSaved` 关闭并 `load()`；空状态增加「批量添加」按钮。

- [ ] **步骤 1：编写失败的测试** — `frontend/src/__tests__/garment-batch-form.spec.js`

```js
vi.mock('@/utils/garment-estimate', () => ({ estimateGarment: vi.fn(async (f) => ({ name: '估算-' + f.name, slot: 'top', slotConfident: false, color: 'black', season: 'all', occasion: 'all', layer: 'na' })) }))
vi.mock('@/utils/image-compress', () => ({ compressImageFile: vi.fn(async (f) => f) }))
vi.mock('@/api/garments', () => ({ garmentsApi: { create: vi.fn(async () => ({ code: 0 })) } }))
vi.mock('@/api/ai', () => ({ aiApi: { getSettings: vi.fn(async () => ({ data: { enabled: false } })), recognize: vi.fn() } }))
```

用例：
```js
it('选择多张图片生成待审核行，自动填入估算标签并忽略非图片', ...) // 2 张 png + 1 个 txt → 2 行，名称/颜色来自估算，显示「待确认」徽标
it('统一设置一键写回所有行', ...) // 选部位=上装/季节=冬季 → 点应用到全部 → 每行对应 select 的值更新
it('全部保存逐件提交，成功后 emit saved', ...) // 点保存 → garmentsApi.create 调用 2 次且 FormData 含 image/name/slot；emitted('saved') 长度 1
it('单件保存失败保留该行并显示错误，成功行不重复提交', ...) // create 第一次 reject 第二次 resolve → 再次点保存只再调 1 次 create
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npx vitest run src/__tests__/garment-batch-form.spec.js`
预期：FAIL，找不到 `GarmentBatchForm.vue`。

- [ ] **步骤 3：实现批量添加组件、单件表单改造与衣柜入口**

- 文件选择用 `Object.defineProperty(input, 'files', ...)` 或 change 事件里的 `e.target.files`；模板上直接 `@change="onPick"`。
- 组件卸载时 `URL.revokeObjectURL` 清理预览。
- 并发控制用一个小的 `runPool(items, limit, worker)` 本地函数即可（可放在组件内或 `utils/pool.js`，本任务内放组件文件内即可）。

- [ ] **步骤 4：运行测试验证通过 + 全量前端测试**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/GarmentBatchForm.vue frontend/src/components/GarmentForm.vue frontend/src/views/WardrobeView.vue frontend/src/__tests__/garment-batch-form.spec.js
git commit -m "feat(frontend): 衣柜批量添加审核台、单件自动估算与 AI 识别按钮"
```

---

### Task 6: 整套穿搭合成图（Canvas）并接入搭配板与我的搭配

**文件：**
- 创建：`frontend/src/utils/outfit-compose.js`
- 创建：`frontend/src/components/OutfitLookCanvas.vue`
- 修改：`frontend/src/components/LookPreviewCard.vue`
- 修改：`frontend/src/components/OutfitBoard.vue`（透传 `name` prop）
- 修改：`frontend/src/views/OutfitView.vue`（给 `OutfitBoard` 传 `:name="name"`）
- 修改：`frontend/src/views/OutfitListView.vue`（预览区换成 `<OutfitLookCanvas :board="boardFromItems(o.items)" :width="360" :height="480" />`）
- 创建：`frontend/src/__tests__/outfit-compose.spec.js`
- 修改：`frontend/src/__tests__/look-preview-card.spec.js`

**接口：**
- `outfit-compose.js` 导出：
  - `boardFromItems(items = [])` → `{ top: [], bottom: [], shoes: [], accessory: [] }`：按 slot 分组，组内按 `sort_order` 升序（缺省保持原顺序），忽略非法 slot。
  - `removeBackgroundMask(width, height, rgba, tolerance = 28, refTolerance = 60)` → `{ ok, mask, bbox }`：四角两两最大距离 > 40 → `ok:false`；参考色=四角均值；边框泛洪；背景占比 >0.9 或 <0.04 → `ok:false`；`bbox = { x, y, w, h }` 为前景包围盒（含 2px 内边距，钳制在画布内）。
  - `computeLookLayout(sizes, W = 750, H = 1000)` → `{ accessory?, bottom?, top?, shoes? }` 每项 `{ x, y, w, h, mode }`，`mode` 默认由调用方后填（本函数不填 mode，只返回 `{x,y,w,h}`）；用等比 contain 放进各自区域并锚定：
    - accessory：区域 x `0.76W–0.96W`，y `0.06H–0.28H`，框内居中
    - bottom：区域 x `0.23W–0.77W`，y `0.36H–0.88H`，顶部居中（y = 0.36H，x 居中）
    - top：区域 x `0.20W–0.80W`，y `0.06H–0.50H`，顶部居中（绘制顺序在下装之后，下摆压住裤腰）
    - shoes：区域 x `0.27W–0.73W`，y `0.80H–0.97H`，底部居中（底边 = 0.97H）
    - 所有矩形取整且必须完全在 `[0,W]×[0,H]` 内；未提供尺寸的部位不出现在返回对象里。
  - `async cutoutImage(img, { maxSide = 512 } = {})` → `{ canvas, ok, tainted?: true }`：缩到 ≤maxSide 画离屏 canvas → `getImageData`（抛 `SecurityError` 时返回 `{ canvas, ok:false, tainted:true }`）→ `removeBackgroundMask` → ok 时按 bbox 裁出带透明底（mask=1 的像素 alpha 置 0）的新 canvas 并 `ok:true`；不可靠时返回原 canvas `ok:false`。
  - `async composeOutfit(board, { width = 750, height = 1000, resolveUrl = (u) => u } = {})` → `{ canvas, usedFallback }`：
    1. 新建 width×height canvas，填充底色 `#f6f2ec`。
    2. 按绘制顺序 `['accessory','bottom','top','shoes']`，每部位取数组最后一个（最外层）；无图片跳过；`loadImage(resolveUrl(item.image_url))`（`crossOrigin='anonymous'`，失败跳过该件）；对每件 `cutoutImage`（一旦某件 tainted 则后面都按卡片模式）。
    3. 以各件实际尺寸（去底裁剪后的 canvas 尺寸或原图尺寸）调 `computeLookLayout`。
    4. 绘制：去底件直接 `drawImage`；卡片模式用圆角矩形（半径 `0.032*width`）裁切 + 白底 + cover 绘制。每件绘制前设阴影 `shadowColor='rgba(60,40,25,.16)'`、`shadowBlur=18`、`shadowOffsetY=10`，画完重置。
- `OutfitLookCanvas.vue`：props `{ board: Object (required), width: Number = 750, height: Number = 1000 }`；内部 `<canvas :width="width" :height="height">`，`watch` 签名（每部位 `长度:id:image_url` 拼串 + width/height）防抖 60ms 调 `composeOutfit(props.board, { width, height, resolveUrl: resolveImageUrl })`，用递增 token 丢弃过期结果；`getContext('2d')` 为 null（jsdom）时安全跳过；`defineExpose({ toBlob })`，`toBlob()` 返回 `Promise<Blob|null>`（失败/tainted 返回 null）；样式 `canvas { display:block; width:100%; height:auto; border-radius:14px; }`。
- `LookPreviewCard.vue`（重写模板与脚本，props 加 `name: { type: String, default: '我的搭配' }`）：
  - 用 `<OutfitLookCanvas ref="lookRef" :board="board" />` 取代 2×2 网格；空搭配仍显示占位（可保留柔和占位块或 canvas 空白区）与 `.look-empty` 文案「还没有衣物，从左侧衣柜点选加入，拼出整套搭配」。
  - 计算 `layerBadges`：`SLOTS` 中件数 > 1 的部位 → `.layer-badge` 文案 `${label} ×${count} 层`。
  - 有衣物时底部 `.look-actions`：左「下载整套图」按钮（`.look-download`，点击调 `lookRef.value?.toBlob()`，为 null 直接返回不抛错；有 blob 时用临时 `<a download="搭配-{name}.png">` 触发下载并 revoke URL）；右「展开 N 件」胶囊（`.look-pill`，emit `expand-all`）。
- `OutfitBoard.vue`：新增 prop `name` 并传给 `LookPreviewCard`。

- [ ] **步骤 1：编写失败的测试**

`outfit-compose.spec.js`：
```js
it('boardFromItems 按部位分组并按 sort_order 升序排列', ...) // 乱序 items → top 组内 0 在前 1 在后；非法 slot 被忽略；缺少的部位是空数组
it('computeLookLayout 上装下摆压住下装腰部、鞋在下装下方', ...) // 给定四部位尺寸：layout.top.y + layout.top.h > layout.bottom.y；layout.shoes.y >= layout.bottom.y + layout.bottom.h * 0.6；accessory 在右上
it('computeLookLayout 所有矩形不越出画布且缺部位时不报错', ...) // 只传 top → 只返回 top，且 x>=0,y>=0,x+w<=W,y+h<=H
it('removeBackgroundMask 在白底上找出前景包围盒', ...) // 40×40 白底中央 10×10 黑块 → ok true，bbox 覆盖中心区域且不贴满全图
it('removeBackgroundMask 背景占比过高（整张纯白）判为不可靠', ...) // ok false
```

`look-preview-card.spec.js`（改写）：
```js
// stub OutfitLookCanvas：{ template: '<div class="look-canvas-stub" />', methods: { toBlob: async () => null } }
it('顶部渲染整套合成图组件并显示多层部位徽标', ...) // .look-canvas-stub 存在；.layer-badge 文本包含 '上装 ×2 层'
it('胶囊显示整套总件数，点击触发 expand-all', ...) // .look-pill 文案 '展开 4 件'，点击 emit('expand-all') 一次
it('下载整套图在拿不到 blob 时不报错', ...) // 点击 .look-download 不抛异常、不产生下载
it('空搭配不显示展开与下载按钮，并给出引导文案', ...) // .look-empty 含 '还没有衣物'；.look-pill/.look-download 不存在
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npx vitest run src/__tests__/outfit-compose.spec.js src/__tests__/look-preview-card.spec.js`
预期：FAIL，找不到 `outfit-compose.js` / `OutfitLookCanvas.vue`。

- [ ] **步骤 3：实现合成工具、组件与接入**

- `OutfitLookCanvas.vue` 中 `resolveImageUrl` 用现有 `@/utils/image`；组件卸载时 `clearTimeout` 防抖定时器。
- `OutfitListView.vue` 移除未使用的 `resolveImageUrl` 导入与旧 `.chip` 样式，新增 `.preview` 内边距与画布样式。
- 注意 `LookPreviewCard.vue` 旧测试里的 `.look-cell` 选择器全部替换为新结构。

- [ ] **步骤 4：运行测试验证通过 + 全量前端测试 + 构建**

运行：`cd frontend && npm run test:unit -- --run`，再 `npm run build`
预期：测试全绿，构建成功。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/utils/outfit-compose.js frontend/src/components/OutfitLookCanvas.vue frontend/src/components/LookPreviewCard.vue frontend/src/components/OutfitBoard.vue frontend/src/views/OutfitView.vue frontend/src/views/OutfitListView.vue frontend/src/__tests__/outfit-compose.spec.js frontend/src/__tests__/look-preview-card.spec.js
git commit -m "feat(frontend): 整套穿搭 Canvas 合成图（上装压裤腰/鞋在裤脚前），接入搭配板与我的搭配"
```

---

### Task 7: 文档同步与端到端验证

**文件：**
- 修改：`README.md`（本地启动默认 SQLite、数据文件位置、AI 设置与 `.env` 变量、功能列表补充批量添加/整套合成图/设置页）
- 修改：`docs/specs/API.md`（新增 `/api/ai/settings`、`/api/ai/test`、`/api/ai/recognize` 说明）
- 修改：`docs/specs/SPEC.md`（补充本次改版功能条目，保持简洁）
- 修改：`backend/.env.example`（若 Task 2 未补齐 AI 变量则补齐）

- [ ] **步骤 1：更新文档**

- README「快速开始」：`cd backend && npm install && npm run dev` 默认用 SQLite（`backend/data/wardrobe.db`），可选 `npm run seed` 生成 demo 账号；说明 `start-dev.bat` 一键启动也默认 sqlite 持久化；说明设置页 `/settings` 填 Base URL / API Key / 拉取模型；说明 `.env` 可用 `AI_BASE_URL / AI_API_KEY / AI_MODEL`。
- API.md 按现有格式补充 `/api/ai/*` 请求/响应字段（Key 只回掩码）。

- [ ] **步骤 2：端到端冒烟验证（真实 SQLite 文件 + 重启）**

写一个临时验证脚本或直接用 `node` 起 `createApp()` 两次（注入 file-based sqlite 仓储，或直接 `npm run dev` 后用 curl）：
1. 启动后端（用临时 `SQLITE_PATH`），注册用户、登录、上传一件带图片的衣物（`/api/garments`）、保存一条搭配；
2. 关闭进程 → 用同一个 `SQLITE_PATH` 重新启动 → 用同一账号登录，`GET /api/garments` 与 `GET /api/outfits` 仍能拿到刚才的数据。
3. 验证 `/api/ai/settings` 返回 `enabled: false`（无 key 环境）。
4. 验证后清理临时数据库文件。

- [ ] **步骤 3：全量测试与构建**

运行：`cd backend && npm test`；`cd frontend && npm run test:unit -- --run`；`cd frontend && npm run build`
预期：全部通过。

- [ ] **步骤 4：Commit**

```bash
git add README.md docs/specs/API.md docs/specs/SPEC.md backend/.env.example
git commit -m "docs: 同步 SQLite 持久化、批量添加、整套合成图与 AI 设置说明"
```