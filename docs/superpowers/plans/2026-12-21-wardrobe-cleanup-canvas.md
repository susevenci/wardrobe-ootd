# 衣柜搭配系统 — 图片清理工作台与自由搭配画布 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 subagent-driven-development（推荐）或 executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 在现有衣柜项目上做局部重构：新增浏览器内图片清理工作台（去底、剔除零散文字水印、手动擦除、导出透明 PNG），把搭配板升级为可自由拖动/缩放/翻转/单件删除的交互画布，并让布局随搭配持久化。

**架构：** 前端新增纯函数模块 `outfit-layout.js`（虚拟舞台 750×1000 的自动排版与布局校验）与 `image-cleanup.js`（泛洪去底、主体保留、手动遮罩与导出策略），新增 `OutfitStage.vue`（DOM 画布 + 指针交互 + Canvas 导出）与 `ImageCleanupDialog.vue`（清理台），接入现有 `OutfitBoard` / `OutfitView` / `GarmentForm` / `GarmentBatchForm`；后端 `outfit_items` 增加可空 `layout_json` 文本列，`outfit.service` 校验并回传 layout，SQLite 自动补列迁移，MySQL 更新建表脚本与迁移 SQL。

**技术栈：** Vue 3 `<script setup>` + Vite + Pinia（已有）；Node 22 + Express + `node:sqlite`（已有）；Vitest + @vue/test-utils + jsdom（已有）。

**规格：** `docs/superpowers/specs/2026-12-21-wardrobe-cleanup-canvas-design.md`（计划的论证依据来自规格，实现前请同时阅读）

## 全局约束

- 不新增任何前后端 npm 依赖；前端纯 JS、Vue 3 `<script setup>`；所有提示文案中文。
- 虚拟舞台固定 `W = 750`、`H = 1000`；部位基准盒：top `{ w:420, h:420, cx:375, cy:290 }`、bottom `{ w:330, h:480, cx:375, cy:650 }`、shoes `{ w:360, h:180, cx:375, cy:900 }`、accessory `{ w:170, h:170, cx:625, cy:150 }`；绘制顺序（由下到上）`accessory → bottom → top → shoes`，同部位按层栈顺序（索引越大越靠上）。
- 布局数据形状仅 `{ x, y, scale, flipH }`；合法范围 `x ∈ [0,750]`、`y ∈ [0,1000]`、`scale ∈ [0.2,3]`，`flipH` 布尔缺省 `false`；非法/缺失回退自动排版；后端对非法 layout 返回 400。
- 旧搭配（`layout` 为 `null`）、旧衣物不透明 JPG 必须兼容；不能破坏 `POST/PUT /api/outfits` 现有不带 layout 的 payload。
- 清理台输出透明 PNG `File`，**不得再经过 `compressImageFile`**；上传单文件上限 5MB；清理只改图片，不改标签与 `edited` 标记。
- 保留现有 1+3 叠穿卡组、展开态滑动与桌面滚轮切换交互；保留 `OutfitDeckOverlay` 整套展开弹层。
- 每个任务遵循 TDD：先写失败测试、运行确认失败、写最少实现、跑测试通过、只提交本任务相关文件。
- 当前分支 `feat/wardrobe-revamp`；不要提交 `start-dev.bat`、`_tmp_skill_export/` 等无关改动。
- 测试命令（仓库根目录下）：`cd backend && npm test`；`cd frontend && npm run test:unit -- --run`；构建 `cd frontend && npm run build`。

## 审查重点（Review Focus）

1. **旧数据 / 坏 layout 数据**：旧搭配 `layout` 缺失或为 `null`、layout 字段类型错误或越界时，打开画布/合成图必须回退自动排版而不是抛错或产生 `NaN` 样式；对应测试：任务 1 `normalizeLayout/resolveBoardItems`、任务 2 API `layout:null` 与 400、任务 4 `boardFromItems` 旧数据。
2. **同部位多件与越界交互**：两件上装必须都渲染且左右错开可见；拖动/缩放不能把中心点拖出舞台或把 scale 弄出 `[0.2,3]`；对应测试：任务 1 两件上装自动排版/`moveLayout`/`scaleLayout`，任务 5 画布渲染 2 个 `.stage-item` 与工具条事件。
3. **清理台读不到像素（跨域 taint / 解码失败 / 无 Canvas）**：必须显示可读错误、禁用确认按钮且可取消，不白屏不崩溃；对应测试：任务 9 组件加载失败/无上下文用例。
4. **透明 PNG 处理与体积**：清理输出必须是 PNG 且不经 JPEG 压缩；blob 超 5MB 自动降到最长边 1000px，仍超限报错；对应测试：任务 8 `cleanFileName`/`chooseExportSide`，任务 10 表单/批量确认后保存提交的是 PNG 且不再调用压缩。
5. **删除同步与空状态**：画布删除、卡组收起态 `×`、展开态“移除”、衣柜点选切换移出都要能单独删一件，且不重复触发/不误触发选中；删空后显示空状态、保存仍被拦截；对应测试：任务 3 `toggleGarmentInSlot`，任务 5 删除事件，任务 6 事件冒泡带 slot，任务 7 `deck-remove` `@click.stop` 与选中测试。

## 文件结构

**前端（新建）**

- `frontend/src/utils/outfit-layout.js`：舞台常量、`SLOT_BOXES`、自动排版、layout 校验/夹取、拖动缩放算术、`resolveBoardItems`。
- `frontend/src/utils/image-cleanup.js`：`removeBackgroundMask`（自 `outfit-compose.js` 迁入）、`keepMainSubject`、`foregroundBBox`、手动遮罩操作与重放、透明合成、裁剪、导出命名与尺寸策略。
- `frontend/src/components/OutfitStage.vue`：可交互搭配画布（渲染全部层、选中、拖动、缩放、翻转、层序、删除、重置、下载、展开入口）。
- `frontend/src/components/ImageCleanupDialog.vue`：图片清理弹窗。
- 测试：`outfit-layout.spec.js`、`outfit-stage.spec.js`、`image-cleanup.spec.js`、`image-cleanup-dialog.spec.js`、`garment-form-cleanup.spec.js`。

**前端（修改/删除）**

- `frontend/src/utils/outfit-board.js`：`serialize`/`deserialize` 携带 layout；新增 `setItemLayout`/`clearItemLayout`/`clearAllLayouts`/`toggleGarmentInSlot`。
- `frontend/src/utils/outfit-compose.js`：按 `resolveBoardItems` 绘制全部 item、透明 PNG 直绘、旧图去底退化；`boardFromItems` 保留 layout；迁出 `removeBackgroundMask` 并 re-export。
- `frontend/src/components/OutfitBoard.vue`：用 `OutfitStage` 替换 `LookPreviewCard`，管理 `selectedId` 与 layout 事件。
- `frontend/src/views/OutfitView.vue`：新增布局更新/重置/toggle 加入移出处理。
- `frontend/src/components/CardDeck.vue`：收起态正面常驻删除 `×`、选中联动、缩略图 `contain`。
- `frontend/src/components/GarmentCard.vue`：缩略图 `contain`（用 `<img>`）。
- `frontend/src/components/OutfitDeckOverlay.vue`：缩略图 `contain`。
- `frontend/src/components/GarmentForm.vue`：接入清理台（新选图与编辑已有图均可清理）。
- `frontend/src/components/GarmentBatchForm.vue`：每行「清理」按钮接入清理台、等待估算任务避免竞态、缩略图 `contain`。
- 删除 `frontend/src/components/LookPreviewCard.vue` 与 `frontend/src/__tests__/look-preview-card.spec.js`（功能并入 `OutfitStage`）。
- 测试更新：`outfit-board.spec.js`、`outfit-compose.spec.js`、`outfit-board-ui.spec.js`、`card-deck.spec.js`、`garment-batch-form.spec.js`、必要时 `outfit-deck-overlay.spec.js`。

**后端**

- `backend/src/db/sqlite.js`：`outfit_items` 建表加 `layout_json TEXT`，`openSqlite` 检测旧库并 `ALTER TABLE` 补列。
- `backend/src/repositories/memory.js` / `mysql.js` / `sqlite.js`：`replaceItems` / `listItems` 读写 `layout_json`。
- `backend/src/services/outfit.service.js`：layout 校验、白名单规范化、`layout_json` 字符串化与响应解析。
- `backend/sql/init.sql`：`outfit_items` 增加 `layout_json TEXT NULL`。
- 新建 `backend/sql/migrate-2026-12-21-add-layout.sql`：已有 MySQL 库的 `ALTER TABLE` 语句。
- 测试更新：`backend/tests/outfits.test.js`、`backend/tests/sqlite-repository.test.js`。

**文档**

- `README.md`、`docs/specs/API.md`、`docs/specs/ARCHITECTURE.md`、`docs/specs/SPEC.md`（功能/表结构/接口同步）。

---

### 任务 1：画布布局纯函数 `outfit-layout.js`

**文件：**
- 创建：`frontend/src/utils/outfit-layout.js`
- 测试：`frontend/src/__tests__/outfit-layout.spec.js`

**接口：**
- `STAGE = { W: 750, H: 1000 }`；`DRAW_ORDER = ['accessory', 'bottom', 'top', 'shoes']`；`SCALE_MIN = 0.2`；`SCALE_MAX = 3`；`SLOT_BOXES` 见全局约束。
- `autoLayoutForSlot(slot, index, total)` → `{ x, y, scale, flipH: false }`：`factor = 1 / (1 + 0.3 * (total - 1))`；`step = SLOT_BOXES[slot].w * factor * 0.55`；`x = cx + (index - (total - 1) / 2) * step`；`y = cy`；`scale = factor`。未知 slot 回退 `top` 盒子。
- `normalizeLayout(raw)` → 合法则返回仅含 `{ x, y, scale, flipH }` 的规范化对象，非法返回 `null`（x/y/scale 必须是有限数字且在范围内，flipH 缺省按 `false`，存在则必须布尔）。
- `clampLayout(layout)` → 新对象，数值夹到合法范围，`flipH = Boolean(layout?.flipH)`。
- `moveLayout(layout, dx, dy)` → `clampLayout({ ...layout, x: layout.x + dx, y: layout.y + dy })`。
- `scaleLayout(layout, factor)` → `clampLayout({ ...layout, scale: layout.scale * factor })`。
- `resolveBoardItems(board)` → 扁平数组，每个元素 `{ ...garment, slot, layout, z }`：按 `DRAW_ORDER` 遍历、同部位按数组顺序；`layout = normalizeLayout(item.layout) || autoLayoutForSlot(slot, index, total)`（`total` 为该部位全部项数）；`z` 为从 1 递增的绘制序号。空/非法 board 返回 `[]`。

- [ ] **步骤 1：编写失败的测试** — `frontend/src/__tests__/outfit-layout.spec.js`

```js
import { describe, it, expect } from 'vitest'
import {
  STAGE, SLOT_BOXES, autoLayoutForSlot, normalizeLayout, clampLayout,
  moveLayout, scaleLayout, resolveBoardItems,
} from '@/utils/outfit-layout'

describe('outfit-layout 布局纯函数', () => {
  it('autoLayoutForSlot：单件在基准中心；两件上装左右错开、缩放缩小且都在舞台内', () => {
    expect(autoLayoutForSlot('top', 0, 1)).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    const a = autoLayoutForSlot('top', 0, 2)
    const b = autoLayoutForSlot('top', 1, 2)
    expect(b.x).toBeGreaterThan(a.x)
    expect(a.scale).toBeCloseTo(1 / 1.3, 6)
    for (const l of [a, b]) {
      const box = SLOT_BOXES.top
      expect(l.x - (box.w * l.scale) / 2).toBeGreaterThanOrEqual(0)
      expect(l.x + (box.w * l.scale) / 2).toBeLessThanOrEqual(STAGE.W)
      expect(l.y - (box.h * l.scale) / 2).toBeGreaterThanOrEqual(0)
      expect(l.y + (box.h * l.scale) / 2).toBeLessThanOrEqual(STAGE.H)
    }
  })

  it('resolveBoardItems：渲染同部位全部项、显式 layout 优先、按绘制顺序给 z', () => {
    const board = {
      top: [{ id: 1, name: '内搭', image_url: 'a' }, { id: 2, name: '外套', image_url: 'b', layout: { x: 100, y: 100, scale: 1.5, flipH: true } }],
      bottom: [{ id: 3 }], shoes: [{ id: 4 }], accessory: [{ id: 5 }],
    }
    const items = resolveBoardItems(board)
    expect(items.map((it) => it.slot)).toEqual(['accessory', 'bottom', 'top', 'top', 'shoes'])
    expect(items.map((it) => it.z)).toEqual([1, 2, 3, 4, 5])
    expect(items.filter((it) => it.slot === 'top')).toHaveLength(2)
    expect(items.find((it) => it.id === 2).layout).toEqual({ x: 100, y: 100, scale: 1.5, flipH: true })
    expect(items.find((it) => it.id === 1).layout).toEqual(autoLayoutForSlot('top', 0, 2))
    expect(resolveBoardItems(null)).toEqual([])
  })

  it('normalizeLayout 拒绝非法/越界数据，clampLayout 夹取并补 flipH', () => {
    expect(normalizeLayout({ x: 375, y: 290, scale: 1, flipH: false })).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    expect(normalizeLayout({ x: 375, y: 290, scale: 1 })).toEqual({ x: 375, y: 290, scale: 1, flipH: false })
    expect(normalizeLayout({ x: '375', y: 290, scale: 1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 800, y: 290, scale: 1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 375, y: 290, scale: 0.1, flipH: false })).toBeNull()
    expect(normalizeLayout({ x: 375, y: 290, scale: 1, flipH: 'yes' })).toBeNull()
    expect(normalizeLayout(null)).toBeNull()
    expect(clampLayout({ x: -50, y: 2000, scale: 9, flipH: 1 })).toEqual({ x: 0, y: 1000, scale: 3, flipH: true })
  })

  it('moveLayout / scaleLayout 夹在合法范围', () => {
    const base = { x: 375, y: 290, scale: 1, flipH: false }
    expect(moveLayout(base, -999, 999)).toEqual({ x: 0, y: 1000, scale: 1, flipH: false })
    expect(scaleLayout(base, 100).scale).toBe(3)
    expect(scaleLayout(base, 0.01).scale).toBe(0.2)
  })
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-layout.spec.js`
预期：FAIL，无法解析 `@/utils/outfit-layout`。

- [ ] **步骤 3：实现 `frontend/src/utils/outfit-layout.js`**

按上方接口实现；`resolveBoardItems` 只遍历 `DRAW_ORDER` 中存在的数组（非数组按空数组），过滤非对象项；返回对象用 `{ ...item, slot, layout, z }`，不修改入参 board。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-layout.spec.js`
预期：PASS（4 个用例）。

- [ ] **步骤 5：运行前端全量测试**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过（现 66 个 + 新增 4 个）。

- [ ] **步骤 6：Commit**

```bash
git add frontend/src/utils/outfit-layout.js frontend/src/__tests__/outfit-layout.spec.js
git commit -m "feat(frontend): 搭配画布布局纯函数与同部位自动错开排版"
```

---

### 任务 2：后端 `layout_json` 持久化、SQLite 迁移与 API 校验

**文件：**
- 修改：`backend/src/db/sqlite.js`（`outfit_items` 建表加 `layout_json TEXT`；`openSqlite` 末尾检测并补列）
- 修改：`backend/src/repositories/memory.js`（`replaceItems` 保留 `layout_json`，`listItems` 原样返回）
- 修改：`backend/src/repositories/mysql.js`（`replaceItems` SQL 写入 `layout_json`）
- 修改：`backend/src/repositories/sqlite.js`（`replaceItems` SQL 写入 `layout_json`）
- 修改：`backend/src/services/outfit.service.js`
- 修改：`backend/sql/init.sql`（`outfit_items` 加 `layout_json TEXT NULL`）
- 测试：`backend/tests/outfits.test.js`、`backend/tests/sqlite-repository.test.js`

**接口：**
- DB：`outfit_items.layout_json TEXT NULL`（SQLite/MySQL），存 `{ x, y, scale, flipH }` 的 JSON 字符串或 `NULL`。
- `outfit.service.js` 请求 item 可选 `layout`：`null`/缺省存 `NULL`；存在必须是普通对象，`x/y/scale` 为有限数字且在范围内、`flipH` 缺省 `false` 且如存在必须布尔；只保留白名单键 `{x,y,scale,flipH}`；不合法抛 `badRequest('layout 不合法')`（HTTP 400）。响应 item 增加 `layout: { x, y, scale, flipH } | null`（解析 `layout_json` 失败按 `null`）。
- `createSqliteRepository(dbPath)` 打开旧库时自动 `ALTER TABLE outfit_items ADD COLUMN layout_json TEXT`；新库建表语句直接含该列。

- [ ] **步骤 1：编写失败的测试**

在 `backend/tests/outfits.test.js` 增加：

```js
it('保存搭配带 layout 并原样返回；未传 layout 时返回 null', async () => {
  const res = await auth(token)(request(app).post('/api/outfits').send({
    name: '带布局', season: 'all', occasion: 'all',
    items: [
      { garmentId: g1.id, slot: 'top', sortOrder: 0, layout: { x: 300, y: 280, scale: 0.8, flipH: true } },
      { garmentId: g2.id, slot: 'top', sortOrder: 1 },
    ],
  }))
  expect(res.status).toBe(201)
  const items = res.body.data.items
  expect(items[0].layout).toEqual({ x: 300, y: 280, scale: 0.8, flipH: true })
  expect(items[1].layout).toBeNull()
  const detail = await auth(token)(request(app).get(`/api/outfits/${res.body.data.id}`))
  expect(detail.body.data.items[0].layout).toEqual({ x: 300, y: 280, scale: 0.8, flipH: true })
})

it('编辑搭配可覆盖与清空 layout', async () => {
  const saved = await save(token, [{ garmentId: g1.id, slot: 'top', sortOrder: 0 }])
  const id = saved.body.data.id
  const put = (layout) => auth(token)(request(app).put(`/api/outfits/${id}`).send({
    name: '改', season: 'all', occasion: 'all',
    items: [{ garmentId: g1.id, slot: 'top', sortOrder: 0, layout }],
  }))
  const withLayout = await put({ x: 400, y: 300, scale: 1.2, flipH: false })
  expect(withLayout.body.data.items[0].layout).toEqual({ x: 400, y: 300, scale: 1.2, flipH: false })
  const cleared = await put(null)
  expect(cleared.body.data.items[0].layout).toBeNull()
})

it('非法 layout 返回 400', async () => {
  for (const layout of [
    { x: 800, y: 290, scale: 1, flipH: false },
    { x: 375, y: 290, scale: 0.1, flipH: false },
    { x: '375', y: 290, scale: 1, flipH: false },
    { x: 375, y: 290, scale: 1, flipH: 'yes' },
    'bad',
  ]) {
    const res = await save(token, [{ garmentId: g1.id, slot: 'top', sortOrder: 0, layout }])
    expect(res.status).toBe(400)
  }
})
```

注意：`save` 辅助函数当前会把对象裁剪为 `{ garmentId, slot, sortOrder }`，需改为保留可选 `layout`（`{ garmentId, slot, sortOrder, ...('layout' in item ? { layout: item.layout } : {}) }`）。

在 `backend/tests/sqlite-repository.test.js` 增加：

```js
it('搭配项持久化 layout_json 并随列表返回', async () => {
  const user = await repo.createUser({ username: 'u1', email: 'u1@x.com', password_hash: 'h' })
  const g = await repo.createGarment({ user_id: user.id, name: '衣', image_url: '/uploads/a.png', slot: 'top', color: 'black', season: 'all', occasion: 'all', layer: 'na' })
  const outfit = await repo.createOutfit({ userId: user.id, name: 'o', season: 'all', occasion: 'all' })
  const layout = JSON.stringify({ x: 320, y: 290, scale: 0.8, flipH: true })
  await repo.replaceItems(outfit.id, [{ garment_id: g.id, slot: 'top', sort_order: 0, layout_json: layout }])
  const items = await repo.listItems(outfit.id)
  expect(items[0].layout_json).toBe(layout)
})

it('旧 schema 数据库打开时自动补 layout_json 列且旧数据可读', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const legacyPath = path.join(dir, 'legacy.db')
  const raw = new DatabaseSync(legacyPath)
  raw.exec(`CREATE TABLE outfit_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, outfit_id INTEGER NOT NULL, garment_id INTEGER NOT NULL,
    slot TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0)`)
  raw.exec(`INSERT INTO outfit_items (outfit_id, garment_id, slot, sort_order) VALUES (1, 1, 'top', 0)`)
  raw.close()
  repo.close()
  repo = createSqliteRepository(legacyPath)
  const cols = await repo.listItems(1)
  expect(cols[0].layout_json).toBeNull()
  repo.close()
  const check = new DatabaseSync(legacyPath)
  expect(check.prepare('PRAGMA table_info(outfit_items)').all().some((c) => c.name === 'layout_json')).toBe(true)
  check.close()
  repo = createSqliteRepository(dbPath)
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd backend && npx vitest run tests/outfits.test.js tests/sqlite-repository.test.js`
预期：FAIL（layout 丢失/未校验、`layout_json` 字段不存在）。

- [ ] **步骤 3：实现数据库与仓储改动**

- `db/sqlite.js`：`SCHEMA` 的 `outfit_items` 建表语句在 `sort_order` 后加逗号与 `layout_json TEXT`；`openSqlite` 执行 `db.exec(SCHEMA)` 后：
  `const cols = db.prepare('PRAGMA table_info(outfit_items)').all(); if (!cols.some((c) => c.name === 'layout_json')) db.exec('ALTER TABLE outfit_items ADD COLUMN layout_json TEXT')`。
- `sql/init.sql`：`outfit_items` 增加 `layout_json TEXT NULL,`（放在 `sort_order` 之后）。
- `repositories/sqlite.js` 与 `mysql.js`：`INSERT INTO outfit_items (outfit_id, garment_id, slot, sort_order, layout_json) VALUES (?, ?, ?, ?, ?)`，参数取 `it.layout_json ?? null`。
- `repositories/memory.js`：`replaceItems` 原样 `{ id, outfit_id, ...it }` 已保留字段，无需额外逻辑；确认不丢 `layout_json`。

- [ ] **步骤 4：实现 `outfit.service.js` 的 layout 校验与返回**

- 模块内增加 `sanitizeLayout(raw)`：`raw == null` → `null`；非普通对象（数组/字符串/数字等）→ 抛 `badRequest('layout 不合法')`；校验并返回 `{ x, y, scale, flipH: raw.flipH === undefined ? false : raw.flipH }`；非法/越界抛 400。
- `validateItems` 对每项调用 `sanitizeLayout(it.layout)`；`toRepoItems` 接收已校验/或重新 sanitize，写入 `layout_json: sanitizeLayout(it.layout) ? JSON.stringify(sanitizeLayout(it.layout)) : null`。
- `decorate` 解析 `layout_json`：空/解析异常 → `null`，再经 `sanitizeLayout` 校验失败则 `null`；响应每项包含 `layout`。

- [ ] **步骤 5：运行测试验证通过**

运行：`cd backend && npm test`
预期：全部通过（原 51 个 + 新增 5 个）。

- [ ] **步骤 6：Commit**

```bash
git add backend/src/db/sqlite.js backend/src/repositories/memory.js backend/src/repositories/mysql.js backend/src/repositories/sqlite.js backend/src/services/outfit.service.js backend/sql/init.sql backend/tests/outfits.test.js backend/tests/sqlite-repository.test.js
git commit -m "feat(backend): 搭配项支持 layout_json 持久化、校验与 SQLite 自动迁移"
```

---

### 任务 3：前端搭配数据层（序列化/布局辅助/加入移出切换）

**文件：**
- 修改：`frontend/src/utils/outfit-board.js`
- 测试：`frontend/src/__tests__/outfit-board.spec.js`

**接口：**
- `serialize(board)`：每项 `{ garmentId: g.id, slot, sortOrder: index, layout: normalizeLayout(g.layout) }`（无/非法 layout → `null`）。
- `deserialize(items)`：每项挂 `layout: normalizeLayout(it.layout)`（后端返回对象；缺失/非法 → `null`）。
- `setItemLayout(board, slot, garmentId, layout)`：返回新 board，目标 item 的 `layout = clampLayout(layout)`；slot/item 不存在返回原 board。
- `clearItemLayout(board, slot, garmentId)`：返回新 board，目标 item 移除 `layout` 属性（其他属性保留）；不存在返回原 board。
- `clearAllLayouts(board)`：返回新 board，所有 item 移除 `layout` 属性。
- `toggleGarmentInSlot(board, garment)`：garment.slot 合法时，已在 `board[slot]` 中（按 id）→ 移除；否则加入（复用 `addToSlot`）。返回新 board。

- [ ] **步骤 1：编写失败的测试** — 在 `frontend/src/__tests__/outfit-board.spec.js` 更新/新增：

```js
// 更新原「序列化记录 sortOrder=层栈索引」期望：
expect(serialize(board)).toEqual([
  { garmentId: 1, slot: 'top', sortOrder: 0, layout: null },
  { garmentId: 2, slot: 'top', sortOrder: 1, layout: null },
  { garmentId: 3, slot: 'bottom', sortOrder: 0, layout: null },
])

it('序列化保留合法 layout，非法 layout 存 null', () => {
  const b = addToSlot(addToSlot(emptyBoard(), 'top', { ...g(1), layout: { x: 300, y: 280, scale: 0.8, flipH: true } }), 'top', { ...g(2), layout: { x: 'bad' } })
  expect(serialize(b)).toEqual([
    { garmentId: 1, slot: 'top', sortOrder: 0, layout: { x: 300, y: 280, scale: 0.8, flipH: true } },
    { garmentId: 2, slot: 'top', sortOrder: 1, layout: null },
  ])
})

it('反序列化保留合法 layout，缺失/非法为 null', () => {
  const board = deserialize([
    { garment_id: 1, slot: 'top', sort_order: 0, name: '内', image_url: 'x', layout: { x: 300, y: 290, scale: 0.8, flipH: false } },
    { garment_id: 2, slot: 'top', sort_order: 1, name: '外', image_url: 'y', layout: { x: 999 } },
  ])
  expect(board.top[0].layout).toEqual({ x: 300, y: 290, scale: 0.8, flipH: false })
  expect(board.top[1].layout).toBeNull()
})

it('setItemLayout / clearItemLayout / clearAllLayouts 不可变更新', () => {
  let b = addToSlot(addToSlot(emptyBoard(), 'top', g(1)), 'top', g(2))
  const b2 = setItemLayout(b, 'top', 2, { x: 200, y: 200, scale: 1.5, flipH: true })
  expect(b.top[1].layout).toBeUndefined()
  expect(b2.top[1].layout).toEqual({ x: 200, y: 200, scale: 1.5, flipH: true })
  const b3 = clearItemLayout(b2, 'top', 2)
  expect(b3.top[1].layout).toBeUndefined()
  expect(b3.top[1].id).toBe(2)
  const b4 = clearAllLayouts(setItemLayout(b3, 'top', 1, { x: 100, y: 100, scale: 1, flipH: false }))
  expect(b4.top.every((it) => !('layout' in it) || it.layout === undefined)).toBe(true)
})

it('toggleGarmentInSlot：未加入则加，已加入再点移出', () => {
  let b = emptyBoard()
  b = toggleGarmentInSlot(b, g(1))
  expect(b.top.map((x) => x.id)).toEqual([1])
  b = toggleGarmentInSlot(b, g(1))
  expect(b.top).toEqual([])
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-board.spec.js`
预期：FAIL（serialize 缺 layout、新导出不存在）。

- [ ] **步骤 3：实现 `frontend/src/utils/outfit-board.js` 修改**

引入 `normalizeLayout, clampLayout` 自 `@/utils/outfit-layout`；实现上述函数；不可变更新（复制数组和变更 item 对象）；`removeFromSlot` 等既有函数保持行为不变。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-board.spec.js`
预期：PASS（全部用例）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/utils/outfit-board.js frontend/src/__tests__/outfit-board.spec.js
git commit -m "feat(frontend): 搭配序列化携带 layout 与布局/加入移出纯函数"
```

---

### 任务 4：合成图按自由布局绘制全部衣物（含翻转与透明 PNG）

**文件：**
- 修改：`frontend/src/utils/outfit-compose.js`
- 测试：`frontend/src/__tests__/outfit-compose.spec.js`

**接口：**
- `boardFromItems(items)`：保持原分组排序逻辑，但每项保留 `layout`（`it.layout ?? null`）；非法 slot 忽略；空入参仍返回四个空数组。
- `hasTransparentCorners(img)`：无 `document`/尺寸无效/读取异常返回 `false`；否则用小 canvas 采样四角 1×1 像素，任一 alpha < 16 返回 `true`。
- `resolveDrawRect(item, width, height)`（新导出纯函数）：按 `SLOT_BOXES[item.slot]` 与 `item.layout` 计算 `{ cx, cy, w, h }`：`cx = layout.x / 750 * width`、`cy = layout.y / 1000 * height`、`w = box.w * layout.scale / 750 * width`、`h = box.h * layout.scale / 1000 * height`；缺失 layout 用 `normalizeLayout(item.layout) || autoLayoutForSlot(slot, 0, 1)` 或由调用方传入有效 layout（函数内兜底）。
- `composeOutfit(board, { width = 750, height = 1000, resolveUrl } = {})`：按 `resolveBoardItems(board)` 顺序遍历**全部** item；逐张加载图片；`hasTransparentCorners(img)` 为 true 直接使用原图（保留 alpha）；否则沿用 `cutoutImage(img)` 启发式去底，失败进入白底圆角卡片退化；用 `resolveDrawRect` 定位，`layout.flipH` 时在盒中心水平镜像；图片按 contain 居中画进盒子。返回 `{ canvas, usedFallback }`。
- 保留导出 `computeLookLayout`、`removeBackgroundMask`、`cutoutImage`（不破坏旧测试/引用）；`composeOutfit` 不再调用 `computeLookLayout`。

- [ ] **步骤 1：编写失败的测试** — 更新 `frontend/src/__tests__/outfit-compose.spec.js`：

```js
import { boardFromItems, computeLookLayout, removeBackgroundMask, hasTransparentCorners, resolveDrawRect } from '@/utils/outfit-compose'
import { resolveBoardItems } from '@/utils/outfit-layout'

it('boardFromItems 保留 layout（含 null）并按部位分组', () => {
  const board = boardFromItems([
    { id: 1, slot: 'top', sort_order: 0, image_url: 'a', layout: { x: 300, y: 290, scale: 0.8, flipH: true } },
    { id: 2, slot: 'top', sort_order: 1, image_url: 'b' },
  ])
  expect(board.top[0].layout).toEqual({ x: 300, y: 290, scale: 0.8, flipH: true })
  expect(board.top[1].layout ?? null).toBeNull()
})

it('resolveDrawRect：两件上装画出不同中心且盒子在画布内', () => {
  const items = resolveBoardItems({ top: [{ id: 1 }, { id: 2 }], bottom: [], shoes: [], accessory: [] })
  const r1 = resolveDrawRect(items[0], 750, 1000)
  const r2 = resolveDrawRect(items[1], 750, 1000)
  expect(r2.cx).toBeGreaterThan(r1.cx)
  for (const r of [r1, r2]) {
    expect(r.cx - r.w / 2).toBeGreaterThanOrEqual(0)
    expect(r.cx + r.w / 2).toBeLessThanOrEqual(750)
    expect(r.cy - r.h / 2).toBeGreaterThanOrEqual(0)
    expect(r.cy + r.h / 2).toBeLessThanOrEqual(1000)
  }
})

it('hasTransparentCorners 在没有 document 时安全返回 false', () => {
  expect(hasTransparentCorners({ naturalWidth: 100, naturalHeight: 100 })).toBe(false)
})
```

原有 `removeBackgroundMask` / `computeLookLayout` / 分组排序测试保留并保持通过。

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-compose.spec.js`
预期：FAIL（新导出不存在、`boardFromItems` 丢 layout）。

- [ ] **步骤 3：实现 `outfit-compose.js` 改造**

- 引入 `resolveBoardItems, SLOT_BOXES, normalizeLayout, autoLayoutForSlot` 自 `@/utils/outfit-layout`。
- `boardFromItems` 的 `push(it)` 改为保留 `layout: it.layout ?? null`。
- 实现 `resolveDrawRect` 与 `hasTransparentCorners`（`document.createElement('canvas')` 2×2，用 `drawImage(img, 0,0,1,1,0,0,1,1)` 等采四角；`getImageData` 放 try/catch）。
- 重写 `composeOutfit` 绘制循环：先收集 `resolveBoardItems(board)`；为每项加载源与 `cut` 标记（透明 PNG 或无背景 → 直用；否则 `cutoutImage`；`!--` 都失败 → `usedFallback = true` 卡片退化）。按 item.z 顺序绘制：`ctx.save()` → 盒中心 `translate(cx, cy)` → `flipH && ctx.scale(-1, 1)` → 若退化先画白底圆角卡片并 `clip` → contain 绘制源图 `drawImage(source, -dw/2, -dh/2, dw, dh)` → `restore()`。阴影保留现有暖色风格参数。
- 保留 `computeLookLayout` 旧实现导出（任务 8 迁移 `removeBackgroundMask` 时一并处理）。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-compose.spec.js`
预期：PASS。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/utils/outfit-compose.js frontend/src/__tests__/outfit-compose.spec.js
git commit -m "feat(frontend): 整套合成图按自由布局绘制全部衣物并支持翻转/透明底"
```

---

### 任务 5：可交互搭配画布 `OutfitStage.vue`

**文件：**
- 创建：`frontend/src/components/OutfitStage.vue`
- 测试：`frontend/src/__tests__/outfit-stage.spec.js`

**接口：**
- Props：`board: Object`（必填）、`name: String`（默认 `'我的搭配'`）、`selectedId: { type: [Number, String], default: null }`。
- Emits：`update:selectedId`、`update-layout (slot, garmentId, layout)`、`remove (slot, garmentId)`、`move (slot, from, to)`、`reset-layout (slot, garmentId)`、`reset-all-layout`、`expand-all`。
- Expose：`toBlob()` → `Promise<Blob|null>`（用 `composeOutfit(props.board, { width: 750, height: 1000, resolveUrl: resolveImageUrl })` 生成，`canvas.toBlob` 不可用/异常返回 null）。
- 关键 DOM 类：`.stage`（tabindex 0，空状态 `.stage-empty`）、`.stage-item`（选中加 `.is-selected`）、`.stage-item img`（翻转内联 `transform: scaleX(-1)`，不转容器）、`.scale-handle`、`.stage-toolbar`、按钮 `.act-flip` / `.act-zoom-in` / `.act-zoom-out` / `.act-inner` / `.act-outer` / `.act-reset` / `.act-delete`、右上 `.stage-reset-all`、`.stage-download`、`.stage-expand`（文案 `展开 N 件`）。

- [ ] **步骤 1：编写失败的测试** — 创建 `frontend/src/__tests__/outfit-stage.spec.js`：

```js
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import OutfitStage from '@/components/OutfitStage.vue'
import { autoLayoutForSlot } from '@/utils/outfit-layout'

vi.mock('@/utils/outfit-compose', () => ({ composeOutfit: vi.fn(async () => ({ canvas: { toBlob: (cb) => cb(null) } })) }))

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = { top: [g(1, '内搭'), g(2, '外套')], bottom: [g(3, '西裤')], shoes: [], accessory: [] }
const effOuterTop = autoLayoutForSlot('top', 1, 2)

describe('OutfitStage 自由搭配画布', () => {
  it('渲染同部位全部衣物（两件上装两个 .stage-item）', () => {
    const w = mount(OutfitStage, { props: { board } })
    expect(w.findAll('.stage-item')).toHaveLength(3)
    expect(w.findAll('.stage-item img').map((i) => i.attributes('alt'))).toEqual(['内搭', '外套', '西裤'])
  })

  it('空搭配显示引导文案且不显示工具按钮', () => {
    const w = mount(OutfitStage, { props: { board: { top: [], bottom: [], shoes: [], accessory: [] } } })
    expect(w.find('.stage-empty').text()).toContain('还没有衣物')
    expect(w.find('.stage-download').exists()).toBe(false)
  })

  it('点击衣物选中、显示工具条；翻转/缩放/重置/删除发出正确事件', async () => {
    const w = mount(OutfitStage, { props: { board, selectedId: 2 } })
    expect(w.find('.stage-toolbar').exists()).toBe(true)
    expect(w.findAll('.stage-item.is-selected')).toHaveLength(1)
    await w.find('.act-flip').trigger('click')
    expect(w.emitted('update-layout')[0]).toEqual(['top', 2, { ...effOuterTop, flipH: true }])
    await w.find('.act-zoom-in').trigger('click')
    expect(w.emitted('update-layout')[1][2].scale).toBeCloseTo(effOuterTop.scale * 1.1, 6)
    await w.find('.act-inner').trigger('click')
    expect(w.emitted('move')[0]).toEqual(['top', 1, 0])
    await w.find('.act-reset').trigger('click')
    expect(w.emitted('reset-layout')[0]).toEqual(['top', 2])
    await w.find('.act-delete').trigger('click')
    expect(w.emitted('remove')[0]).toEqual(['top', 2])
  })

  it('重置全部/下载/展开入口可用，键盘 Delete 与方向键工作', async () => {
    const w = mount(OutfitStage, { props: { board, selectedId: 1 } })
    await w.find('.stage-reset-all').trigger('click')
    expect(w.emitted('reset-all-layout')).toHaveLength(1)
    await w.find('.stage-expand').trigger('click')
    expect(w.emitted('expand-all')).toHaveLength(1)
    await w.find('.stage-download').trigger('click')
    await flushPromises()
    await w.find('.stage').trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update-layout')[0][2].x).toBeCloseTo(autoLayoutForSlot('top', 0, 2).x + 4, 6)
    await w.find('.stage').trigger('keydown', { key: 'Delete' })
    expect(w.emitted('remove')[0]).toEqual(['top', 1])
  })
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-stage.spec.js`
预期：FAIL，找不到 `OutfitStage.vue`。

- [ ] **步骤 3：实现 `OutfitStage.vue`**

- 计算属性：`items = computed(() => resolveBoardItems(props.board))`；`selected = computed(() => items.value.find((it) => it.id === props.selectedId) || null)`。
- 模板：`<div class="stage" tabindex="0" @pointerdown.self="select(null)" @keydown.delete.prevent="removeSelected" @keydown.backspace.prevent="removeSelected" @keydown.escape="select(null)">`；`v-for="item in items" :key="`${item.slot}-${item.id}`"` 的 `.stage-item`：内联 `:style="itemStyle(item)"`、`@pointerdown.stop="onItemPointerDown($event, item)"`、`@click.stop="select(item.id)"`；内部 `<img :src="resolveImageUrl(item.image_url)" :alt="item.name || ''" draggable="false" :style="{ transform: item.layout.flipH ? 'scaleX(-1)' : 'none' }">`；选中时渲染 `<button type="button" class="scale-handle" aria-label="拖拽缩放" @pointerdown.stop="beginScale($event, item)"></button>`。
- `itemStyle(item)`：`{ left: pct(layout.x/750), top: pct(layout.y/1000), width: pct(box.w*layout.scale/750), height: pct(box.h*layout.scale/1000), zIndex: item.z }`（`pct = (n) => `${n * 100}%``；容器只 `translate(-50%, -50%)`，翻转只作用在 `img`）。
- 指针：`beginMove(e, item)` / `beginScale(e, item)` 记录 `{ type, pointerId, slot: item.slot, garmentId: item.id, startX, startY, startLayout: item.layout, rect: stageRef.getBoundingClientRect(), startDist }`；`stageRef.setPointerCapture?.(e.pointerId)`（不存在则跳过）；`onPointerMove` 中 move 用 `moveLayout(startLayout, dx / rect.width * 750, dy / rect.height * 1000)`，scale 用 `scaleLayout(startLayout, curDist / startDist)`（`startDist < 2` 忽略），emit `update-layout(drag.slot, drag.garmentId, next)`（实时视觉反馈；startLayout 为解析后的有效布局，因此首次操作自动排版项即固化为显式 layout）；`onPointerEnd` 清空 drag 状态并 `releasePointerCapture?.(pointerId)`。stage 元素绑 `@pointermove="onPointerMove" @pointerup="onPointerEnd" @pointercancel="onPointerEnd"`。
- 工具条（`v-if="selected"`）：显示 `selected.name` + 上述按钮；翻转/缩放从 `selected.layout` 计算并通过 `update-layout` 发出；`act-inner`/`act-outer` 按 `board[slot]` 中索引 emit `move`，边界 disabled；`act-reset` → `reset-layout`；`act-delete` → `remove` 并 `select(null)`。
- 键盘：`.stage` 上 `@keydown.delete.prevent="removeSelected" @keydown.backspace.prevent="removeSelected" @keydown.escape="select(null)"`；方向键把选中项按 `moveLayout(selected.layout, ±4, 0)` / `moveLayout(selected.layout, 0, ±4)` 经 `update-layout` 发出；无选中项时直接 return。
- 顶部右侧：`.stage-reset-all`「自动排版全部」→ emit `reset-all-layout`；`.stage-download`「下载整套图」→ `download()`（同旧 `LookPreviewCard.download` 逻辑，文件名 `搭配-${props.name || '我的搭配'}.png`，blob 为空直接返回）；`.stage-expand`「展开 {{ items.length }} 件」→ emit `expand-all`。
- 空状态：`items.length === 0` 时渲染 `.stage-empty` 文案「还没有衣物，从左侧衣柜点选加入，拼出整套搭配」，隐藏工具条/下载/重置全部/展开。
- `select(id)`：`emit('update:selectedId', id)`。
- 样式：`.stage { position:relative; aspect-ratio:3/4; overflow:hidden; border-radius:18px; background: linear-gradient(180deg,#f8f4ee,#f1eae2); touch-action:none; outline:none; }`；`.stage-item { position:absolute; transform:translate(-50%,-50%); touch-action:none; cursor:grab; }`；`.stage-item img { display:block; width:100%; height:100%; object-fit:contain; pointer-events:none; user-select:none; filter: drop-shadow(0 8px 14px rgba(60,40,25,.14)); }`；选中 `.stage-item.is-selected { outline:2px dashed var(--brand); outline-offset:4px; border-radius:10px; }`；`.scale-handle` 定位右下 `right:-10px; bottom:-10px; width:28px; height:28px; border-radius:50%; background:var(--brand); border:3px solid #fff; cursor:nwse-resize;`；工具条/按钮暖色圆角样式，移动端可换行；沿用现有 `prefers-reduced-motion` 习惯（减少动画时去掉过渡）。翻转只作用于内层 `img`（等价视觉效果，避免把缩放手柄一起镜像）。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-stage.spec.js`
预期：PASS（4 个用例）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/OutfitStage.vue frontend/src/__tests__/outfit-stage.spec.js
git commit -m "feat(frontend): 新增可拖动/缩放/翻转/单件删除的 OutfitStage 画布"
```

---

### 任务 6：把 `OutfitStage` 接入搭配板与搭配页，移除旧预览卡

**文件：**
- 修改：`frontend/src/components/OutfitBoard.vue`
- 修改：`frontend/src/views/OutfitView.vue`
- 修改：`frontend/src/__tests__/outfit-board-ui.spec.js`
- 删除：`frontend/src/components/LookPreviewCard.vue`
- 删除：`frontend/src/__tests__/look-preview-card.spec.js`
- 修改（如断言受影响）：`frontend/src/__tests__/outfit-deck-overlay.spec.js`

**接口：**
- `OutfitBoard` 事件：`move`、`remove`、`update-layout (slot, garmentId, layout)`、`reset-layout (slot, garmentId)`、`reset-all-layout`；内部 `selectedId = ref(null)` 传给 `OutfitStage`（`selected-id` + `@update:selected-id`）与 `CardDeck`（`selected-id` + `@select`）；`watch(items ids)` 当选中 id 不在 board 中时清为 `null`。
- `OutfitView` 处理函数：`updateItemLayout(slot, garmentId, layout)` → `board.value = setItemLayout(board.value, slot, garmentId, layout)`；`resetItemLayout(slot, garmentId)` → `board.value = clearItemLayout(board.value, slot, garmentId)`；`resetAllLayouts()` → `board.value = clearAllLayouts(board.value)`；模板把三个事件接到 `OutfitBoard`，副标题改为「点击左侧衣物加入/移出；画布可拖动、缩放、翻转，点选后可删除」。

- [ ] **步骤 1：编写失败的测试** — 重写 `frontend/src/__tests__/outfit-board-ui.spec.js`：

```js
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import OutfitBoard from '@/components/OutfitBoard.vue'
import OutfitStage from '@/components/OutfitStage.vue'

const g = (id, name) => ({ id, name, image_url: `/uploads/${id}.jpg` })
const board = { top: [g(1, '打底衫'), g(2, '毛衣'), g(3, '外套')], bottom: [g(4, '西裤')], shoes: [], accessory: [] }
const mountBoard = () => mount(OutfitBoard, { props: { board }, global: { stubs: { teleport: true } } })

describe('OutfitBoard 编排', () => {
  it('渲染 OutfitStage 画布和四个部位卡组；画布列出全部 4 件', () => {
    const w = mountBoard()
    expect(w.find('.stage').exists()).toBe(true)
    expect(w.findAll('.stage-item')).toHaveLength(4)
    expect(w.findAll('.deck')).toHaveLength(4)
  })

  it('画布事件带 slot 前缀冒泡到 OutfitBoard；卡组调序/移除保持原参数', async () => {
    const w = mountBoard()
    const stage = w.findComponent(OutfitStage)
    stage.vm.$emit('update-layout', 'top', 3, { x: 10, y: 20, scale: 1, flipH: true })
    stage.vm.$emit('reset-layout', 'top', 3)
    stage.vm.$emit('reset-all-layout')
    await w.vm.$nextTick()
    expect(w.emitted('update-layout')[0]).toEqual(['top', 3, { x: 10, y: 20, scale: 1, flipH: true }])
    expect(w.emitted('reset-layout')[0]).toEqual(['top', 3])
    expect(w.emitted('reset-all-layout')).toHaveLength(1)

    await w.findAll('.deck-pill')[0].trigger('click')
    const slides = w.findAll('.slide-card')
    await slides[1].find('.slide-btn.inner').trigger('click')
    await slides[1].find('.slide-btn.remove').trigger('click')
    expect(w.emitted('move')).toEqual([['top', 1, 0]])
    expect(w.emitted('remove')).toEqual([['top', 2]])
  })

  it('点画布「展开 N 件」打开整套弹层，关闭后收起', async () => {
    const w = mountBoard()
    await w.find('.stage-expand').trigger('click')
    expect(w.find('.ov-dialog').exists()).toBe(true)
    expect(w.find('.ov-title').text()).toBe('整套搭配 · 4 件')
    expect(w.findAll('.ov-card')).toHaveLength(4)
    await w.find('.ov-close').trigger('click')
    expect(w.find('.ov-dialog').exists()).toBe(false)
  })
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/outfit-board-ui.spec.js`
预期：FAIL（仍渲染 `LookPreviewCard`，`.stage` / `.stage-expand` 不存在）。

- [ ] **步骤 3：改造 `OutfitBoard.vue`、`OutfitView.vue` 并删除旧文件**

- `OutfitBoard.vue`：`import OutfitStage from '@/components/OutfitStage.vue'`；移除 `LookPreviewCard`/`showAll` 逻辑保留 `OutfitDeckOverlay`；`defineEmits(['move', 'remove', 'update-layout', 'reset-layout', 'reset-all-layout'])`；`selectedId` 同步；给 `CardDeck` 传 `:selected-id="selectedId"` 并 `@select="selectedId = $event"`（`CardDeck` 新 props 在任务 7 加，Vue 会自动透传未知 attr 作为 fallthrough，若触发 Vue 警告不影响测试；也可在任务 7 一并检查）。
- `OutfitView.vue`：从 `@/utils/outfit-board` 新引入 `setItemLayout, clearItemLayout, clearAllLayouts`；新增三个处理函数并绑定到 `<OutfitBoard @update-layout="updateItemLayout" @reset-layout="resetItemLayout" @reset-all-layout="resetAllLayouts">`。
- `git rm frontend/src/components/LookPreviewCard.vue frontend/src/__tests__/look-preview-card.spec.js`（旧测试中的空状态/下载断言已迁入 `outfit-stage.spec.js`）。
- 检查 `outfit-deck-overlay.spec.js` 如因 `OutfitBoard` 依赖变化报错，按需更新 stub。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过（旧 `look-preview-card` 已删除，其他测试通过）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/OutfitBoard.vue frontend/src/views/OutfitView.vue frontend/src/__tests__/outfit-board-ui.spec.js frontend/src/__tests__/outfit-deck-overlay.spec.js
git rm frontend/src/components/LookPreviewCard.vue frontend/src/__tests__/look-preview-card.spec.js
git commit -m "feat(frontend): 搭配板接入自由画布并持久化每件布局"
```

---

### 任务 7：补齐删除入口、选中联动与缩略图完整显示

**文件：**
- 修改：`frontend/src/components/CardDeck.vue`
- 修改：`frontend/src/components/GarmentCard.vue`
- 修改：`frontend/src/components/OutfitDeckOverlay.vue`
- 修改：`frontend/src/views/OutfitView.vue`（左侧衣柜点选切换加入/移出）
- 测试：`frontend/src/__tests__/card-deck.spec.js`

**接口：**
- `CardDeck` 新增 props：`selectedId: { type: [Number, String], default: null }`；新增 emit `select (garmentId)`。
  - 收起态 `.deck-card.front` 内新增 `<button type="button" class="deck-remove" aria-label="移除{{ front.name }}" @click.stop="emit('remove', front.id)">×</button>`；正面卡片加 `:class="{ 'is-selected': front.id === selectedId }"`，点击正面卡片 `@click.stop="emit('select', front.id)"`。
  - 展开态 `article.slide-card` 加 `:class="{ 'is-active': i === active, 'is-selected': card.id === selectedId }"` 与 `@click="emit('select', card.id)"`；内部 `.slide-btn` 和 `.deck-arrow` 全部加 `@click.stop`，避免操作按钮顺手选中。
- `OutfitView.vue`：`toggleGarment(g)` → `board.value = toggleGarmentInSlot(board.value, g)`；`isSelected(g)` → `Boolean(board.value[g.slot]?.some((it) => it.id === g.id))`；模板 `<GarmentCard ... :selected="isSelected(g)" @toggle="toggleGarment" />`；删除旧 `addGarment`。
- 缩略图：`GarmentCard.vue` 的 `.thumb` 改为 `<img class="thumb-img" :src="imageSrc" :alt="garment.name" loading="lazy">` + CSS `width:100%; height:100%; object-fit:contain; padding:4px;`（保留角标/按钮绝对定位与 `background: var(--brand-soft)`）；`CardDeck.vue` 的 `.deck-card img`、`.slide-media img` 改 `object-fit: contain`；`OutfitDeckOverlay.vue` 的 `.ov-media img` 改 `object-fit: contain`。

- [ ] **步骤 1：编写失败的测试** — 在 `frontend/src/__tests__/card-deck.spec.js` 增加：

```js
it('收起态正面卡片常驻 ×：点击直接移除正面那件且不触发 select', async () => {
  const w = mountDeck()
  const btn = w.find('.deck-card.front .deck-remove')
  expect(btn.exists()).toBe(true)
  expect(btn.attributes('aria-label')).toContain('外套')
  await btn.trigger('click')
  expect(w.emitted('remove')).toEqual([[3]])
  expect(w.emitted('select')).toBeUndefined()
})

it('selectedId 高亮对应正面卡片；点击正面 emit select', async () => {
  const w = mountDeck(three, { selectedId: 3 })
  expect(w.find('.deck-card.front.is-selected').exists()).toBe(true)
  await w.find('.deck-card.front').trigger('click')
  expect(w.emitted('select')).toEqual([[3]])
})

it('展开态点击卡片 emit select，点移除只触发 remove', async () => {
  const w = mountDeck()
  await w.find('.deck-pill').trigger('click')
  const slides = w.findAll('.slide-card')
  await slides[1].trigger('click')
  await slides[1].find('.slide-btn.remove').trigger('click')
  expect(w.emitted('select')).toEqual([[2]])
  expect(w.emitted('remove')).toEqual([[2]])
})
```

`mountDeck(items = three, extraProps = {})` 需支持传 props（`props: { slotKey: 'top', slotLabel: '上装', items, ...extraProps }`）。

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/card-deck.spec.js`
预期：FAIL（`.deck-remove` 不存在、未 emit select、`selectedId` 无高亮）。

- [ ] **步骤 3：实现 `CardDeck.vue`、`GarmentCard.vue`、`OutfitDeckOverlay.vue`、`OutfitView.vue` 修改**

按上方接口实现；确认 `CardDeck` 原有收起/展开/滚轮/滑动/watch 行为不变；衣柜点选切换后，`GarmentCard` 的 `.check.on` 正常显示 ✓。缩略图 CSS 注意 `object-fit: contain` 后背景保持暖色，不再裁掉衣服。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run`
预期：全部通过（`card-deck.spec.js` 原有用例 + 新增 3 个）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/CardDeck.vue frontend/src/components/GarmentCard.vue frontend/src/components/OutfitDeckOverlay.vue frontend/src/views/OutfitView.vue frontend/src/__tests__/card-deck.spec.js
git commit -m "feat(frontend): 补齐单件删除入口、选中联动与缩略图完整显示"
```

---

### 任务 8：图片清理纯函数模块与导出策略

**文件：**
- 创建：`frontend/src/utils/image-cleanup.js`
- 修改：`frontend/src/utils/outfit-compose.js`（移出 `removeBackgroundMask` 并 re-export 导入）
- 测试：`frontend/src/__tests__/image-cleanup.spec.js`

**接口：**
- 常量：`PNG_MAX_BYTES = 5 * 1024 * 1024`、`EXPORT_MAX_SIDE = 1600`、`EXPORT_FALLBACK_SIDE = 1000`。
- `removeBackgroundMask(width, height, rgba, tolerance = 28, refTolerance = 60)`：从 `outfit-compose.js` 原样迁移，返回值 `{ ok, mask, bbox }` 语义不变。
- `keepMainSubject(mask, width, height, { minRatio = 0.12 } = {})` → 新 `Uint8Array`：对前景（`mask[i] === 0`）做 4 邻域连通域标记，面积 `< 最大连通域面积 * minRatio` 的前景块改记为背景（1）；不修改入参。
- `foregroundBBox(mask, width, height, padding = 0)` → `{ x, y, w, h } | null`（非背景像素包围盒，padding 可为正/负并夹到画布，空前景返回 null）。
- 手动遮罩操作：`applyOperation(manualMask, width, height, op)` → 新 `Uint8Array`；op 形状：
  - `{ type: 'erase' | 'restore', points: [{ x, y }, ...], radius }`：把路径（相邻点按半径步长插值）覆盖的圆形区域设为 `1`（erase）或 `0`（restore）；
  - `{ type: 'rect', x, y, w, h }`：矩形区域设为 `1`。
- `buildManualMask(width, height, ops, upto = ops.length)` → 从全 0 开始重放 `ops.slice(0, upto)` 得到 `manualMask`（撤销/重做靠改 `upto`）。
- `applyMasksToImageData(rgba, width, height, baseMask, manualMask)` → 新 `Uint8ClampedArray`：`baseMask[i] === 1 || manualMask[i] === 1` 的像素 alpha 置 0，其余保持原值。
- `cropToBounds(rgba, width, height, bbox)` → `{ width, height, data }`：按 bbox 拷贝 RGBA 子图。
- `cleanFileName(name)`：去扩展名后拼 `-clean.png`；空/无扩展名用 `image-clean.png`。
- `chooseExportSide(currentMaxSide, byteSize, maxBytes = PNG_MAX_BYTES)`：`byteSize <= maxBytes` → `currentMaxSide`；否则若 `currentMaxSide > EXPORT_FALLBACK_SIDE` → `EXPORT_FALLBACK_SIDE`；否则 `null`（表示仍超限）。

- [ ] **步骤 1：编写失败的测试** — 创建 `frontend/src/__tests__/image-cleanup.spec.js`：

```js
import { describe, it, expect } from 'vitest'
import {
  PNG_MAX_BYTES, removeBackgroundMask, keepMainSubject, foregroundBBox,
  buildManualMask, applyMasksToImageData, cropToBounds, cleanFileName, chooseExportSide,
} from '@/utils/image-cleanup'

const maskOf = (w, h, fn) => {
  const m = new Uint8Array(w * h); fn(m); return m
}

it('keepMainSubject：剔除与主体不相连的小前景块并收缩包围盒', () => {
  const W = 60, H = 60
  const mask = new Uint8Array(W * H).fill(1) // 1=背景
  const paint = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * W + x] = 0 }
  paint(15, 15, 35, 35) // 主体 400 px
  paint(50, 2, 53, 5)   // 9 px 零散“文字”
  paint(2, 50, 5, 53)   // 9 px 零散“水印”
  paint(53, 53, 56, 56) // 9 px 零散噪点
  const kept = keepMainSubject(mask, W, H)
  expect(kept[20 * W + 20]).toBe(0)
  for (const [x, y] of [[51, 3], [3, 51], [54, 54]]) expect(kept[y * W + x]).toBe(1)
  const bbox = foregroundBBox(kept, W, H, 2)
  expect(bbox).toEqual({ x: 13, y: 13, w: 24, h: 24 })
  expect(mask[3 * W + 51]).toBe(0) // 不修改入参
})

it('buildManualMask：erase/restore/rect 生效，upto 模拟撤销重做', () => {
  const ops = [
    { type: 'erase', points: [{ x: 10, y: 10 }], radius: 3 },
    { type: 'rect', x: 20, y: 20, w: 5, h: 5 },
    { type: 'restore', points: [{ x: 10, y: 10 }], radius: 3 },
  ]
  const m1 = buildManualMask(40, 40, ops, 1)
  expect(m1[10 * 40 + 10]).toBe(1)
  const m2 = buildManualMask(40, 40, ops, 2)
  expect(m2[22 * 40 + 22]).toBe(1)
  const m3 = buildManualMask(40, 40, ops, 3)
  expect(m3[10 * 40 + 10]).toBe(0)
  expect(m3[22 * 40 + 22]).toBe(1)
})

it('applyMasksToImageData：自动去底与手动擦除都变透明，restore 不能恢复自动去底的背景', () => {
  const W = 4, H = 1
  const rgba = new Uint8ClampedArray(W * H * 4).fill(200)
  const baseMask = maskOf(W, H, (m) => { m[0] = 1 }) // 第 0 像素是自动去底背景
  const manualMask = maskOf(W, H, (m) => { m[1] = 1; m[2] = 0 }) // 第 1 像素手动擦除
  const out = applyMasksToImageData(rgba, W, H, baseMask, manualMask)
  expect(out[3]).toBe(0)
  expect(out[1 * 4 + 3]).toBe(0)
  expect(out[2 * 4 + 3]).toBe(200)
  expect(out[3 * 4 + 3]).toBe(200)
})

it('foregroundBBox 空前景返回 null；cropToBounds 拷贝正确子图', () => {
  const empty = new Uint8Array(16).fill(1)
  expect(foregroundBBox(empty, 4, 4)).toBeNull()
  const rgba = new Uint8ClampedArray(16).map((_, i) => i)
  const crop = cropToBounds(rgba, 4, 4, { x: 1, y: 1, w: 2, h: 2 })
  expect(crop.width).toBe(2); expect(crop.height).toBe(2)
  expect(Array.from(crop.data.slice(0, 4))).toEqual(Array.from(rgba.slice((1 * 4 + 1) * 4, (1 * 4 + 1) * 4 + 4)))
})

it('cleanFileName 与 chooseExportSide 的导出策略', () => {
  expect(cleanFileName('外套.JPG')).toBe('外套-clean.png')
  expect(cleanFileName('')).toBe('image-clean.png')
  expect(chooseExportSide(1600, 1024)).toBe(1600)
  expect(chooseExportSide(1600, PNG_MAX_BYTES + 1)).toBe(1000)
  expect(chooseExportSide(1000, PNG_MAX_BYTES + 1)).toBeNull()
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/image-cleanup.spec.js`
预期：FAIL，模块不存在。

- [ ] **步骤 3：实现 `image-cleanup.js` 并迁移 `removeBackgroundMask`**

- 将 `outfit-compose.js` 中 `removeBackgroundMask` 函数体移到 `image-cleanup.js`；`outfit-compose.js` 顶部 `import { removeBackgroundMask } from './image-cleanup'` 并 `export { removeBackgroundMask } from './image-cleanup'`，`cutoutImage` 照常调用。
- 实现其余纯函数：`keepMainSubject` 用显式栈/队列 + `Int32Array` 连通域标记（避免递归）；`buildManualMask` / `applyOperation` 注意对每点半径覆盖圆形/胶囊连续采样（`steps = Math.max(1, Math.ceil(dist / Math.max(1, radius / 2)))`）；`applyMasksToImageData` 拷贝原 RGBA 后改 alpha；`cropToBounds` 用循环逐行拷贝。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/image-cleanup.spec.js src/__tests__/outfit-compose.spec.js`
预期：PASS（image-cleanup 新用例 + outfit-compose 原有 `removeBackgroundMask` 用例通过）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/utils/image-cleanup.js frontend/src/utils/outfit-compose.js frontend/src/__tests__/image-cleanup.spec.js
git commit -m "feat(frontend): 图片清理纯函数（主体保留/手动遮罩/透明合成/导出策略）"
```

---

### 任务 9：图片清理弹窗 `ImageCleanupDialog.vue`

**文件：**
- 创建：`frontend/src/components/ImageCleanupDialog.vue`
- 测试：`frontend/src/__tests__/image-cleanup-dialog.spec.js`

**接口：**
- Props：`open: Boolean`、`source: [File, String, null]`、`title: String`（默认 `'清理图片'`）。
- Emits：`confirm (File)`、`cancel`。
- DOM 类（供测试）：`.cleanup-dialog`、`.cleanup-title`、`.cleanup-canvas`、`.cleanup-status`、`.cleanup-error`、`.cleanup-confirm`、`.cleanup-cancel`、`.cleanup-tool-eraser`、`.cleanup-tool-restore`、`.cleanup-tool-rect`、`.cleanup-brush`、`.cleanup-undo`、`.cleanup-redo`、`.cleanup-auto`、`.cleanup-original`、`.cleanup-keep-main`、`.cleanup-close`。
- 内部状态：`working`（`{ canvas, ctx, imageData, width, height, maxSide }`）、`baseMask`、`ops`、`cursor`、`tool`、`brush`（默认 36）、`keepMain`（默认 true）、`loading`、`error`、`statusText`、`drag`。

- [ ] **步骤 1：编写失败的测试** — 创建 `frontend/src/__tests__/image-cleanup-dialog.spec.js`：

```js
import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ImageCleanupDialog from '@/components/ImageCleanupDialog.vue'

describe('ImageCleanupDialog 图片清理弹窗', () => {
  it('open=false 不渲染弹窗；open=true 渲染标题与工具栏，点取消 emit cancel', async () => {
    const w = mount(ImageCleanupDialog, { props: { open: false, source: null }, global: { stubs: { teleport: true } } })
    expect(w.find('.cleanup-dialog').exists()).toBe(false)
    await w.setProps({ open: true })
    expect(w.find('.cleanup-title').text()).toBe('清理图片')
    for (const sel of ['.cleanup-tool-eraser', '.cleanup-tool-restore', '.cleanup-tool-rect', '.cleanup-brush', '.cleanup-undo', '.cleanup-redo', '.cleanup-auto', '.cleanup-original', '.cleanup-keep-main', '.cleanup-confirm', '.cleanup-cancel']) {
      expect(w.find(sel).exists()).toBe(true)
    }
    expect(w.find('.cleanup-brush').attributes('min')).toBe('8')
    expect(w.find('.cleanup-brush').attributes('max')).toBe('120')
    await w.find('.cleanup-cancel').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
  })

  it('无 source 或读取像素失败（jsdom 无 Canvas 2D）时显示错误/禁用确认，且不崩溃', async () => {
    const w = mount(ImageCleanupDialog, { props: { open: true, source: null }, global: { stubs: { teleport: true } } })
    await flushPromises()
    expect(w.find('.cleanup-confirm').attributes('disabled')).toBeDefined()
    expect(w.find('.cleanup-error').exists() || w.find('.cleanup-status').exists()).toBe(true)
    await w.find('.cleanup-close').trigger('click')
    expect(w.emitted('cancel')).toHaveLength(1)
  })
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/image-cleanup-dialog.spec.js`
预期：FAIL，组件不存在。

- [ ] **步骤 3：实现 `ImageCleanupDialog.vue`**

- 使用 `<Teleport to="body">` + `<div v-if="open" class="cleanup-backdrop" @click.self="emit('cancel')">`（`@click.self` 仅在未保存时取消；打开期间禁止页面滚动可加 `watch(open)` 处理 `document.body.style.overflow`，关闭还原）。
- `watch(() => [props.open, props.source], load, { immediate: true })`：`open=false` 清状态返回；`source` 为空时 `working=null`、`statusText='请先选择图片'`、确认禁用；`source` 为 `File` 用 `URL.createObjectURL`，否则字符串 URL（清理时 revoke 自己创建的 URL）。`const img = new Image(); img.crossOrigin = 'anonymous'`，`onload` 后按 `EXPORT_MAX_SIDE` 等比缩到工作 canvas（`Math.min(1, EXPORT_MAX_SIDE / Math.max(nw, nh))`）；`ctx = canvas.getContext('2d')`，若 `!ctx` 或 `getImageData` 抛错抛出统一错误。
  - 捕获错误时：`error = source 是字符串 ? '图片来自网络，无法读取像素；请重新选择本地原图' : '图片加载失败，请换一张图片'`（若 `getContext` 不存在也走此提示/「无法初始化画布」），`working = null`，确认禁用。
- `runAuto()`：`removeBackgroundMask(w, h, data)`；`ok=false` → `baseMask = new Uint8Array(w*h)`，`statusText = '自动去底没把握，已保留原图，可用橡皮擦手动清理'`；`ok=true` → `baseMask = keepMain ? keepMainSubject(res.mask, w, h) : new Uint8Array(res.mask)`，`statusText = '已自动去底并剔除零散小元素，可用橡皮擦微调'`；清空 `ops=[]; cursor=0`；`renderPreview()`。
- `renderPreview()`：`manualMask = buildManualMask(w, h, ops, cursor)`；`out = applyMasksToImageData(working.imageData.data, w, h, baseMask, manualMask)`；`previewCtx.putImageData(new ImageData(out, w, h), 0, 0)`（`ImageData` 不存在时用 `createImageData` + set 兼容）。预览 canvas 显示棋盘格 CSS 背景。
- 工具栏：工具切换按钮（`eraser` 默认 / `restore` / `rect`，当前工具加 `is-active`）；笔刷滑块 `<input type="range" class="cleanup-brush" min="8" max="120" v-model.number="brush">`；`撤销`/`重做`（到边界 disabled）；`<label class="cleanup-keep-main"><input type="checkbox" v-model="keepMain" @change="runAuto">只保留最大主体</label>`；`.cleanup-auto`「重新自动去底」；`.cleanup-original`「恢复原图」；底部 `.cleanup-cancel`「取消」、`.cleanup-confirm`「使用清理后的图片」（`loading` 或无可用工作图或内容为空时 disabled，确认中显示「处理中…」）。
- 工具交互：canvas 设 `touch-action: none`，Pointer Events（`@pointerdown`、`@pointermove`、`@pointerup`、`@pointercancel`）统一鼠标/触摸；`onPointerDown/Move/Up` 换算 canvas 显示坐标到图像像素（`e.clientX - rect.left` 乘 `w / rect.width`）；`tool==='rect'` 拖矩形，抬起生成 `{ type:'rect', x, y, w, h }`；`erase`/`restore` 拖动采集 points，抬起生成 `{ type: tool, points, radius: brush }`；拖动过程中在预览上叠加显示当前半透明笔刷圆/选框并实时重绘预览，指针抬起提交一条操作；每次 push 后 `cursor = ops.length`；`undo()` `cursor = Math.max(0, cursor-1)`；`redo()` `cursor = Math.min(ops.length, cursor+1)`。
- 「只保留最大主体」改变时调用 `runAuto()`；`.cleanup-auto` 重新 `runAuto()`；`.cleanup-original` → `baseMask = 全 0`、`ops=[]; cursor=0`、`statusText='已恢复原图，请用橡皮擦手动清理'`、`renderPreview()`。
- `confirm()`：需 `working && !loading && cursor-ready`；`manualMask = buildManualMask(w, h, ops, cursor)`；`finalMask` 合成成最终 `Uint8Array`（`baseMask[i] === 1 || manualMask[i] === 1 ? 1 : 0`）；`bbox = foregroundBBox(finalMask, w, h, 6)`，`!bbox` 时设 `statusText='没有可保留的衣物内容'` 并返回；`finalData = applyMasksToImageData(working.imageData.data, w, h, baseMask, manualMask)`；`cropped = cropToBounds(finalData, w, h, bbox)`；创建导出 canvas（宽高 `cropped.width/height`）→ `putImageData` → `toBlob` PNG；用 `chooseExportSide(Math.max(cropped.width, cropped.height), blob.size)`：返回 `1600`/原值直接用；返回 `1000` → 把导出 canvas 等比缩到最长边 1000 再造一次 `toBlob('image/png')`；返回 `null` → `error='清理后的图片过大，请换一张原图'` 并返回。生成 `new File([blob], cleanFileName(props.source?.name || 'image'), { type: 'image/png' })`，`emit('confirm', file)`。
- 样式：居中弹窗 `width: min(760px, 100%)`、最大高度 `calc(100vh - 24px)`、内容可滚动；棋盘格 `background-image: linear-gradient(45deg, #eee 25%, transparent 25%), ...`（标准灰白格）；工具条按钮圆角、当前工具高亮；移动端工具栏换行。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/image-cleanup-dialog.spec.js`
预期：PASS（2 个用例）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/ImageCleanupDialog.vue frontend/src/__tests__/image-cleanup-dialog.spec.js
git commit -m "feat(frontend): 新增图片清理工作台弹窗（自动去底/主体保留/手动擦除/PNG 导出）"
```

---

### 任务 10：清理台接入单件表单、批量审核台与编辑已有衣物

**文件：**
- 修改：`frontend/src/components/GarmentForm.vue`
- 修改：`frontend/src/components/GarmentBatchForm.vue`
- 测试：创建 `frontend/src/__tests__/garment-form-cleanup.spec.js`；修改 `frontend/src/__tests__/garment-batch-form.spec.js`

**接口：**
- `GarmentForm.vue`：
  - 新增 `cleanupOpen = ref(false)`、`cleanupSource = ref(null)`、`ownedPreviewUrl`（记录自己创建的 blob URL，替换/卸载时 revoke）。
  - 上传区增加 `<button type="button" class="cleanup-btn" :disabled="!preview" @click="openCleanup">清理图片</button>`；`openCleanup()` 设 `cleanupSource.value = image.value || preview.value; cleanupOpen.value = true`（编辑已有衣物未重新选图时 `image` 为 null，传 `preview` URL）。
  - `<ImageCleanupDialog :open="cleanupOpen" :source="cleanupSource" @confirm="onCleanupConfirm" @cancel="cleanupOpen = false" />`。
  - `onCleanupConfirm(file)`：`cleanupOpen=false`；revoke 旧 `ownedPreviewUrl`；`const url = URL.createObjectURL(file); ownedPreviewUrl = url; preview.value = url; image.value = file`；**不调用** `compressImageFile(file)`。
  - `onImageChange` 中把原预览 URL 按 owned 管理（revoke 旧 blob，必要时记住）。
  - 预览 `.preview` CSS 改为 `background: var(--brand-soft) center/contain no-repeat;`（不再裁切）；提示文案「点击更换图片（≤5MB），会自动估算标签；可点「清理图片」去底、去文字水印」。
- `GarmentBatchForm.vue`：
  - 新增 `cleanupRow = ref(null)`、`cleanupSource = ref(null)`。
  - 每行在 `.status-badge` 与 `.remove-btn` 附近增加 `<button type="button" class="row-clean-btn" :disabled="saving || row.status === 'saved' || row.status === 'saving'" :aria-label="`清理「${row.name}」的图片`" @click="openRowCleanup(row)">清理</button>`。
  - `async function openRowCleanup(row)`：`try { await row._estimating } catch {}`（等压缩/估算完成，避免 `row.file` 被回写覆盖）→ `cleanupSource.value = row.file; cleanupRow.value = row`。
  - 模板底部 `<ImageCleanupDialog :open="Boolean(cleanupRow)" :source="cleanupSource" @confirm="onRowCleanupConfirm" @cancel="closeRowCleanup" />`。
  - `onRowCleanupConfirm(file)`：`const row = cleanupRow.value`；若空返回；`row.file = file`；revoke 旧 `row.preview` 并从 `previewUrls` 删除；`const url = URL.createObjectURL(file); row.preview = url; previewUrls.add(url)`；不触碰 `row.edited` 与标签；`cleanupRow.value = null; cleanupSource.value = null`。
  - 缩略图 `.thumb`：改为 `<img v-if="row.preview" class="thumb-img" :src="row.preview" alt="">` + CSS `width:100%; height:100%; object-fit:contain; display:block;`；网格列模板在桌面/移动端为清理按钮留位置（移动端不挤压）。

- [ ] **步骤 1：编写失败的测试**

创建 `frontend/src/__tests__/garment-form-cleanup.spec.js`：

```js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import GarmentForm from '@/components/GarmentForm.vue'
import { garmentsApi } from '@/api/garments'
import { aiApi } from '@/api/ai'
import { compressImageFile } from '@/utils/image-compress'

vi.mock('@/utils/garment-estimate', () => ({ estimateGarment: vi.fn(async () => ({ name: '估算名', slot: 'top', slotConfident: true, color: 'black', season: 'all', occasion: 'all', layer: 'na' })) }))
vi.mock('@/utils/image-compress', () => ({ compressImageFile: vi.fn(async (f) => f) }))
vi.mock('@/api/garments', () => ({ garmentsApi: { create: vi.fn(), update: vi.fn() } }))
vi.mock('@/api/ai', () => ({ aiApi: { getSettings: vi.fn(async () => ({ data: { enabled: false } })), recognize: vi.fn() } }))

const cleanFile = new File(['png'], 'coat-clean.png', { type: 'image/png' })
const DialogStub = {
  name: 'ImageCleanupDialog', props: ['open', 'source'], emits: ['confirm', 'cancel'],
  setup(_, { emit }) { return { confirm: () => emit('confirm', cleanFile) } },
  template: '<button class="stub-clean-confirm" @click="confirm">confirm</button>',
}

beforeEach(() => { vi.clearAllMocks(); garmentsApi.create.mockResolvedValue({}); garmentsApi.update.mockResolvedValue({}) })

it('新选图点清理并确认：image 换成清理后的 PNG，保存提交 PNG 且不再压缩', async () => {
  const w = mount(GarmentForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  const input = w.find('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [new File(['jpg'], 'coat.jpg', { type: 'image/jpeg' })], configurable: true })
  await input.trigger('change'); await flushPromises()
  expect(compressImageFile).toHaveBeenCalledTimes(1)
  await w.find('.cleanup-btn').trigger('click')
  await w.find('.stub-clean-confirm').trigger('click')
  expect(compressImageFile).toHaveBeenCalledTimes(1) // 清理后的 PNG 没再压缩
  await w.find('form').trigger('submit.prevent'); await flushPromises()
  const fd = garmentsApi.create.mock.calls[0][0]
  const sent = fd.get('image')
  expect(sent.type).toBe('image/png')
  expect(sent.name).toBe('coat-clean.png')
})

it('编辑已有衣物：清理入口以当前图片 URL 打开，保存走 PUT 替换图片', async () => {
  const w = mount(GarmentForm, {
    props: { garment: { id: 7, name: '旧衣', slot: 'top', color: 'black', season: 'all', occasion: 'all', layer: 'na', image_url: '/uploads/old.png' } },
    global: { stubs: { ImageCleanupDialog: DialogStub } },
  })
  await flushPromises()
  await w.find('.cleanup-btn').trigger('click')
  await w.find('.stub-clean-confirm').trigger('click')
  await w.find('form').trigger('submit.prevent'); await flushPromises()
  expect(garmentsApi.update).toHaveBeenCalledTimes(1)
  expect(garmentsApi.update.mock.calls[0][0]).toBe(7)
  expect(garmentsApi.update.mock.calls[0][1].get('image').name).toBe('coat-clean.png')
})
```

在 `frontend/src/__tests__/garment-batch-form.spec.js` 顶部补 `import { compressImageFile } from '@/utils/image-compress'`，并在文件内定义与上面相同的 `cleanFile`/`DialogStub`，增加：

```js
it('行内清理：等待估算后用清理后的 PNG 替换 row.file，保存提交 PNG 且标签不变', async () => {
  const w = mount(GarmentBatchForm, { global: { stubs: { ImageCleanupDialog: DialogStub } } })
  await flushPromises()
  await pickFiles(w, [new File(['a'], '裤子.png', { type: 'image/png' })])
  const nameBefore = w.find('.batch-row input[type="text"]').element.value
  await w.find('.row-clean-btn').trigger('click')
  await w.find('.stub-clean-confirm').trigger('click')
  expect(w.find('.batch-row input[type="text"]').element.value).toBe(nameBefore)
  await findButton(w, '全部保存').trigger('click'); await flushPromises()
  const sent = garmentsApi.create.mock.calls[0][0].get('image')
  expect(sent.type).toBe('image/png')
  expect(sent.name).toBe('coat-clean.png')
  expect(compressImageFile).toHaveBeenCalledTimes(1)
})
```

- [ ] **步骤 2：运行测试验证失败**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/garment-form-cleanup.spec.js src/__tests__/garment-batch-form.spec.js`
预期：FAIL（`.cleanup-btn` / `.row-clean-btn` 不存在，保存的是原图）。

- [ ] **步骤 3：实现 `GarmentForm.vue` 与 `GarmentBatchForm.vue` 接入**

按上方接口实现；注意所有 blob URL 生命周期（替换/卸载 revoke）；`GarmentForm` 提交逻辑不变（`if (image.value) fd.append('image', image.value, image.value.name || 'image.jpg')`）；`GarmentBatchForm` 保存逻辑同样直接用 `row.file`。`GarmentBatchForm` 的 AI 识别队列仍按原逻辑使用 `row.file`。

- [ ] **步骤 4：运行测试验证通过**

运行：`cd frontend && npm run test:unit -- --run src/__tests__/garment-form-cleanup.spec.js src/__tests__/garment-batch-form.spec.js`
预期：PASS（新 2 个 + 批量原有用例 + 新 1 个）。

- [ ] **步骤 5：Commit**

```bash
git add frontend/src/components/GarmentForm.vue frontend/src/components/GarmentBatchForm.vue frontend/src/__tests__/garment-form-cleanup.spec.js frontend/src/__tests__/garment-batch-form.spec.js
git commit -m "feat(frontend): 单件/批量/编辑接入图片清理台，清理 PNG 不再压缩"
```

---

### 任务 11：文档同步与全量回归

**文件：**
- 创建：`backend/sql/migrate-2026-12-21-add-layout.sql`
- 修改：`docs/specs/API.md`、`docs/specs/ARCHITECTURE.md`、`docs/specs/SPEC.md`、`README.md`

- [ ] **步骤 1：写迁移 SQL 与文档**

- `backend/sql/migrate-2026-12-21-add-layout.sql`：`ALTER TABLE outfit_items ADD COLUMN layout_json TEXT NULL;`（首行注释：已有 MySQL 库执行；新库直接用 `init.sql`）。
- `docs/specs/API.md`：`POST/PUT /api/outfits` 的 `items` 示例补 `layout` 可选字段与规则（`null`/缺省=自动排版；`x∈[0,750]`、`y∈[0,1000]`、`scale∈[0.2,3]`、`flipH` 布尔；非法返回 400）；响应 item 增加 `layout`。
- `docs/specs/ARCHITECTURE.md`：`outfit_items` 表补 `layout_json TEXT` 字段及说明；目录/核心模块补充 `outfit-layout.js`、`OutfitStage.vue`、`image-cleanup.js`、`ImageCleanupDialog.vue` 的职责。
- `docs/specs/SPEC.md`：核心功能补「图片清理」「自由搭配画布与布局持久化」「多入口单件删除」。
- `README.md`：核心功能列表补充以上三点；MySQL 部署章节补「已有库升级执行 `backend/sql/migrate-2026-12-21-add-layout.sql`」；AI 配置说明不变。

- [ ] **步骤 2：运行全部自动化检查**

运行：
```bash
cd backend && npm test
```
预期：全部通过（51 + 新增 5 个）。

```bash
cd frontend && npm run test:unit -- --run
```
预期：全部通过（原 66 个扣除已删除的 `look-preview-card.spec.js` 4 个 + 各任务新增用例）。

```bash
cd frontend && npm run build
```
预期：构建成功，无报错。

- [ ] **步骤 3：按规格 6.2 手动验收（浏览器/移动端视口）**

按 `docs/superpowers/specs/2026-12-21-wardrobe-cleanup-canvas-design.md` 6.2 的 6 条逐项验收：图片清理/兜底、自由画布 5 件全显示与保存重开、下载 PNG 与“我的搭配”缩略图一致、四种删除入口、旧数据兼容、390px 移动端触控。发现问题回到对应任务修复并更新测试。

- [ ] **步骤 4：检查 git 状态并 Commit**

```bash
git status --short
git add backend/sql/migrate-2026-12-21-add-layout.sql docs/specs/API.md docs/specs/ARCHITECTURE.md docs/specs/SPEC.md README.md
git commit -m "docs: 同步图片清理、自由画布与 layout_json 迁移说明"
```

确认 `start-dev.bat` 与 `_tmp_skill_export/` 等无关改动未被提交。