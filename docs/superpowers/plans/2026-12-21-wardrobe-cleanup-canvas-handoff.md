# 衣柜搭配系统局部重构 — 剩余任务交接（任务 2–11）

> 交接时间：2026-12-22。执行方式：子代理驱动开发（SDD，逐任务实现 → 独立审查 → 修复循环 → 账本）。

## 1. 当前状态

- **仓库**：`E:\ZJH\Learning\Front-end framework\Final Project`
- **分支**：`feat/wardrobe-revamp`
- **当前 HEAD**：`ae93f11 docs: 剩余任务 2-11 交接文档`（交接文档自身即为最新提交；任务 1 的功能提交为 `305a9c4`）
- **计划提交**：`47ff2f6 docs: 图片清理工作台与自由搭配画布实现计划`
- **任务 2 审查 BASE**：`ae93f11`（从当前 HEAD 起算，避免把交接文档提交算进任务 2 的审查包）
- **设计文档（已获批）**：`docs/superpowers/specs/2026-12-21-wardrobe-cleanup-canvas-design.md`
- **完整实现计划**：`docs/superpowers/plans/2026-12-21-wardrobe-cleanup-canvas.md`
- **已完成**：任务 1（`frontend/src/utils/outfit-layout.js` + `frontend/src/__tests__/outfit-layout.spec.js`）。实测前端全量测试 15 个文件 / 71 个用例通过；独立审查结论：规格 ✅、任务质量通过，无关键/重要问题。
- **尚未开始**：任务 2–11（代码未改动、未分派）。
- **未提交且不要动的文件**：`start-dev.bat`（已修改）、`_tmp_skill_export/`（未跟踪）。
- **SDD 本地工作区（由 `.superpowers/sdd/.gitignore` 中的 `*` 忽略，非根 `.gitignore`）**：`.superpowers/sdd/2026-12-21-wardrobe-cleanup-canvas/`
  - `progress.md`：账本（已记录任务 1 完成、审查次要项、R1–R5 裁决）
  - `plan-path`、`global-constraints.md`、`task-1-brief.md`、`task-1-report.md`：任务 1 执行残留与本轮全局约束快照
  - `task-2-brief.md` … `task-11-brief.md`：按计划抽取的各任务简报（丢失时可按计划中 `### 任务 N：` 标题重新抽取）
  - `review-47ff2f6..305a9c4.diff`：任务 1 审查包

## 2. 任务 1 已产出接口（下游任务直接使用）

`frontend/src/utils/outfit-layout.js` 导出：

- 常量：`STAGE = { W: 750, H: 1000 }`、`DRAW_ORDER = ['accessory', 'bottom', 'top', 'shoes']`、`SCALE_MIN = 0.2`、`SCALE_MAX = 3`
- `SLOT_BOXES = { top: { w: 420, h: 420, cx: 375, cy: 290 }, bottom: { w: 330, h: 480, cx: 375, cy: 650 }, shoes: { w: 360, h: 180, cx: 375, cy: 900 }, accessory: { w: 170, h: 170, cx: 625, cy: 150 } }`
- `autoLayoutForSlot(slot, index, total)`：`factor = 1 / (1 + 0.3 * (total - 1))`、`step = box.w * factor * 0.55`、`x = cx + (index - (total - 1) / 2) * step`、`y = cy`、`scale = factor`、`flipH: false`
- `normalizeLayout(raw)` → 合法返回 `{ x, y, scale, flipH }`（仅四字段），非法/越界返回 `null`（闭区间：`x∈[0,750]`、`y∈[0,1000]`、`scale∈[0.2,3]`）
- `clampLayout(layout)`、`moveLayout(layout, dx, dy)`、`scaleLayout(layout, factor)`
- `resolveBoardItems(board)` → 按绘制顺序返回 `[{ ...item, slot, layout, z }]`，同部位缺失/非法 layout 回退自动排版，`z` 从 1 递增，不修改入参

任务 1 审查留下的次要备忘（不阻塞后续）：

- `resolveBoardItems` 在过滤非对象项之前取 `total/index`，若部位数组混入脏项，有效项仍按原数组长度排版。
- `clampLayout` 用 `Number()` 转换，字符串数字会被接受，与 `normalizeLayout` 严格度不同；非有限数字回退默认 `x=375,y=500,scale=1`。
- 两个任务 1 新文件结尾缺少换行符。

## 3. 全局约束（所有剩余任务必须遵守）

- 不新增任何前后端 npm 依赖；前端纯 JS、Vue 3 `<script setup>`；提示文案中文。
- 虚拟舞台固定 `W=750`、`H=1000`；部位基准盒：top `{w:420,h:420,cx:375,cy:290}`、bottom `{w:330,h:480,cx:375,cy:650}`、shoes `{w:360,h:180,cx:375,cy:900}`、accessory `{w:170,h:170,cx:625,cy:150}`；绘制顺序 `accessory → bottom → top → shoes`，同部位索引越大越靠上。
- 布局数据仅 `{ x, y, scale, flipH }`；合法范围 `x∈[0,750]`、`y∈[0,1000]`、`scale∈[0.2,3]`，`flipH` 布尔缺省 `false`；非法/缺失回退自动排版；后端对非法 layout 返回 400。
- 旧搭配（`layout` 为 `null`）、旧衣物不透明 JPG 必须兼容；不能破坏不带 layout 的 `POST/PUT /api/outfits` 现有 payload。
- 清理台输出透明 PNG `File`，**不得再经过 `compressImageFile`**；上传单文件上限 5MB；清理只改图片，不改标签与 `edited` 标记。
- 保留现有 1+3 叠穿卡组、展开态滑动、桌面滚轮切换与 `OutfitDeckOverlay` 弹层。
- 每任务遵循 TDD：先写失败测试 → 运行确认失败 → 最少实现 → 跑测试通过 → 只提交本任务文件。
- 测试命令（仓库根目录下 PowerShell）：`cd backend; npm test`；`cd frontend; npm run test:unit -- --run`；构建 `cd frontend; npm run build`。

## 4. 审查重点（Review Focus）

1. **旧数据 / 坏 layout**：缺失、`null`、非法类型、越界时画布/合成图回退自动排版，不抛错、不出 `NaN` 样式（任务 1/2/4 测试覆盖）。
2. **同部位多件与越界交互**：两件上装都渲染且错开；拖动/缩放不越出舞台且 scale 夹在 `[0.2,3]`（任务 1/5 测试覆盖）。
3. **清理台读不到像素**：跨域 taint / 解码失败 / 无 Canvas 时显示错误、禁用确认、可取消（任务 9 测试覆盖）。
4. **透明 PNG 与体积**：导出必须 PNG 且不再压缩；>5MB 降最长边 1000px，仍超限报错（任务 8/10 测试覆盖）。
5. **删除同步与空状态**：画布删除、卡组收起态 `×`、展开态移除、衣柜点选移出均只删一件且不误触发；删空显示空状态、保存被拦截（任务 3/5/6/7 测试覆盖）。

## 5. 已记录裁决（Rulings）

- **R1**：`removeBackgroundMask` 保留位置参数签名 `(width, height, rgba, tolerance = 28, refTolerance = 60)`（规格文字说保留原签名，代码与既有测试都是位置参数）。
- **R2**：任务 6 先给 `CardDeck` 传 `selected-id`/`@select`，任务 7 才补 prop/emit，中间态 Vue 会 fallthrough，无害；任务 7 完成契约。
- **R3**：直接使用现有 `feat/wardrobe-revamp` 分支作为隔离工作区，不另外建 worktree；不改无关未提交文件。
- **R4**：清理弹窗在当前遮罩下没有任何前景像素时禁用确认按钮；`confirm()` 导出前仍再次检查 `foregroundBBox`。
- **R5**：导出最长边以 **1600** 为准（`EXPORT_MAX_SIDE = 1600`，与 `compressImageFile` 现状及设计文档 §5.1.2 载图 / §5.1.3 导出一节一致）；设计文档 §3 约束里的「1200px」为笔误，任务 11 文档同步时一并修正。审查者不得因 1600 与设计文档 §3 不符而判违规。

## 6. 剩余 10 个任务总览

| 任务 | 一句话目标 | 主要文件 | 提交信息 |
| --- | --- | --- | --- |
| 2 | 后端 `layout_json` 持久化、SQLite 自动补列与 API 校验 | `backend/src/db/sqlite.js`、三仓储、`outfit.service.js`、`sql/init.sql`、2 个后端测试文件 | `feat(backend): 搭配项支持 layout_json 持久化、校验与 SQLite 自动迁移` |
| 3 | 前端搭配序列化携带 layout、布局更新/清空与加入移出切换 | `frontend/src/utils/outfit-board.js` + spec | `feat(frontend): 搭配序列化携带 layout 与布局/加入移出纯函数` |
| 4 | 合成图按自由布局绘制全部衣物、翻转与透明 PNG 识别 | `frontend/src/utils/outfit-compose.js` + spec | `feat(frontend): 整套合成图按自由布局绘制全部衣物并支持翻转/透明底` |
| 5 | 新建可交互画布 `OutfitStage.vue` | `frontend/src/components/OutfitStage.vue` + spec | `feat(frontend): 新增可拖动/缩放/翻转/单件删除的 OutfitStage 画布` |
| 6 | 搭配板接入 `OutfitStage`，删除旧 `LookPreviewCard` | `OutfitBoard.vue`、`OutfitView.vue`、board-ui spec；删旧组件与 spec | `feat(frontend): 搭配板接入自由画布并持久化每件布局` |
| 7 | 补齐删除入口、选中联动与缩略图完整显示 | `CardDeck.vue`、`GarmentCard.vue`、`OutfitDeckOverlay.vue`、`OutfitView.vue`、card-deck spec | `feat(frontend): 补齐单件删除入口、选中联动与缩略图完整显示` |
| 8 | 图片清理纯函数模块与导出策略（迁出 `removeBackgroundMask`） | `frontend/src/utils/image-cleanup.js`、`outfit-compose.js` + spec | `feat(frontend): 图片清理纯函数（主体保留/手动遮罩/透明合成/导出策略）` |
| 9 | 新建图片清理弹窗 `ImageCleanupDialog.vue` | 新组件 + spec | `feat(frontend): 新增图片清理工作台弹窗（自动去底/主体保留/手动擦除/PNG 导出）` |
| 10 | 清理台接入单件表单、批量审核台与编辑已有衣物 | `GarmentForm.vue`、`GarmentBatchForm.vue`、表单 spec + batch spec | `feat(frontend): 单件/批量/编辑接入图片清理台，清理 PNG 不再压缩` |
| 11 | 文档同步、MySQL 迁移 SQL、全量回归 | `backend/sql/migrate-2026-12-21-add-layout.sql`、`docs/specs/*.md`、`README.md` | `docs: 同步图片清理、自由画布与 layout_json 迁移说明` |

## 7. 各任务执行细则

### 任务 2：后端 `layout_json` 持久化、SQLite 迁移与 API 校验

- **简报**：`task-2-brief.md`
- **修改**：`backend/src/db/sqlite.js`（`outfit_items` 建表加 `layout_json TEXT`；`openSqlite` 查 `PRAGMA table_info(outfit_items)` 缺列则 `ALTER TABLE`）、`backend/src/repositories/{memory,mysql,sqlite}.js`（`replaceItems` 写 `layout_json`，`listItems` 原样返回）、`backend/src/services/outfit.service.js`、`backend/sql/init.sql`
- **接口**：请求 item 可选 `layout`；`null`/缺省存 `NULL`；存在须为普通对象，`x/y/scale` 有限数字且在范围内、`flipH` 缺省 false 且若存在须布尔；白名单只存 `{x,y,scale,flipH}`；非法抛 `badRequest('layout 不合法')`（400）。响应 item 增加 `layout`（解析失败/为空 → `null`）。
- **测试**：`backend/tests/outfits.test.js` 新增 3 个用例（带 layout 保存/返回、编辑覆盖与清空、非法 layout 400）；注意更新 `save` 辅助函数保留可选 `layout`。`backend/tests/sqlite-repository.test.js` 新增 2 个用例（`layout_json` 往返、旧 schema 自动补列且旧行可读）。运行 `cd backend; npm test`。

### 任务 3：前端搭配数据层

- **简报**：`task-3-brief.md`
- **修改**：`frontend/src/utils/outfit-board.js`、`frontend/src/__tests__/outfit-board.spec.js`
- **接口**：`serialize` 每项 `{ garmentId, slot, sortOrder, layout }`（非法/缺失 layout → `null`）；`deserialize` 读取 `layout` 并 `normalizeLayout`（非法/缺失 → `null`）；新增 `setItemLayout(board, slot, garmentId, layout)`、`clearItemLayout(board, slot, garmentId)`、`clearAllLayouts(board)`、`toggleGarmentInSlot(board, garment)`，全部返回新 board（不可变）。
- **测试**：更新原 serialize 期望含 `layout: null`；新增合法/非法 layout、不可变更新、toggle 加入/移出用例。

### 任务 4：合成图按自由布局绘制全部衣物

- **简报**：`task-4-brief.md`
- **修改**：`frontend/src/utils/outfit-compose.js`、`frontend/src/__tests__/outfit-compose.spec.js`
- **接口**：`boardFromItems` 保留每项 `layout`；新导出 `hasTransparentCorners(img)`（无 document/异常安全返回 false）与 `resolveDrawRect(item, width, height)`；`composeOutfit(board, { width = 750, height = 1000, resolveUrl } = {})` 按 `resolveBoardItems` 遍历**全部** item，透明四角直绘，否则 `cutoutImage`，失败退白底圆角卡片；按 `layout.flipH` 水平镜像（中心不变）；返回 `{ canvas, usedFallback }`。保留 `computeLookLayout`、`removeBackgroundMask`、`cutoutImage` 导出（任务 8 才迁 `removeBackgroundMask`）。
- **测试**：`boardFromItems` 保留 layout、`resolveDrawRect` 两件上装中心不同且都在画布内、`hasTransparentCorners` 安全返回 false；保留原 `removeBackgroundMask` / `computeLookLayout` 测试。

### 任务 5：`OutfitStage.vue` 可交互画布

- **简报**：`task-5-brief.md`
- **新建**：`frontend/src/components/OutfitStage.vue`、`frontend/src/__tests__/outfit-stage.spec.js`
- **接口**：props `board`、`name`（默认 `'我的搭配'`）、`selectedId`（`[Number,String]`，默认 null）；emits `update:selectedId`、`update-layout(slot, garmentId, layout)`、`remove(slot, garmentId)`、`move(slot, from, to)`、`reset-layout(slot, garmentId)`、`reset-all-layout`、`expand-all`；expose `toBlob()`。
- **关键行为**：渲染全部 `.stage-item`（含两件上装），空状态 `.stage-empty` 显示引导并隐藏下载/工具条；选中显示 `.stage-toolbar`；指针拖动/右下 `.scale-handle` 缩放（数学用任务 1 的 `moveLayout`/`scaleLayout`，`setPointerCapture` 需可选调用）；键盘 Delete/Backspace 删除、方向键每次平移 4 虚拟像素、Esc 取消选中；按钮 `.act-flip/.act-zoom-in/.act-zoom-out/.act-inner/.act-outer/.act-reset/.act-delete`，右上 `.stage-reset-all/.stage-download/.stage-expand`（文案 `展开 N 件`）；翻转只作用于内层 `img`，不镜像手柄；保留 `prefers-reduced-motion` 处理。
- **测试**：jsdom 无 PointerEvent，拖拽坐标数学由任务 1 纯函数覆盖；组件测试覆盖渲染 2 个上装、空状态、选中工具条、翻转/放大/往里一层/重置/删除事件、重置全部/展开/下载/方向键与 Delete；**另须覆盖点击 `.stage-item` 后 emit `update:selectedId`**（补齐选中联动契约的测试缺口）。

### 任务 6：接入 `OutfitStage` 并移除旧预览卡

- **简报**：`task-6-brief.md`
- **修改**：`frontend/src/components/OutfitBoard.vue`、`frontend/src/views/OutfitView.vue`、`frontend/src/__tests__/outfit-board-ui.spec.js`（必要时 `outfit-deck-overlay.spec.js`）；**删除** `LookPreviewCard.vue` 与 `look-preview-card.spec.js`
- **接口**：`OutfitBoard` 事件 `move/remove/update-layout/reset-layout/reset-all-layout`；内部 `selectedId` 联动 `OutfitStage`（`selected-id` + `@update:selected-id`）与 `CardDeck`（`selected-id` + `@select`）；选中 id 不在 board 时清空；`OutfitView` 增加 `updateItemLayout/resetItemLayout/resetAllLayouts`（用任务 3 函数）并绑定事件，副标题改为「点击左侧衣物加入/移出；画布可拖动、缩放、翻转，点选后可删除」。
- **测试**：重写 `outfit-board-ui.spec.js` 覆盖 `.stage`、`.stage-item` 4 件、画布事件带 slot 冒泡、卡组调序/移除、`展开 N 件` 打开 `OutfitDeckOverlay` 等。

### 任务 7：补齐删除入口、选中联动与缩略图完整显示

- **简报**：`task-7-brief.md`
- **修改**：`CardDeck.vue`（新增 props `selectedId` 默认 null、emit `select`；收起态正面 `.deck-remove` `@click.stop` 删除；正面/展开卡片点击 emit select；`.slide-btn`/`.deck-arrow` 加 `@click.stop`；缩略图 contain）、`GarmentCard.vue`（`.thumb` 改 `<img class="thumb-img">` + contain）、`OutfitDeckOverlay.vue`（`.ov-media img` contain）、`OutfitView.vue`（衣柜点选改 `toggleGarment`：`toggleGarmentInSlot`；`isSelected` 传 `:selected`；移除旧 `addGarment`；提示可加点选移出文案）、`card-deck.spec.js`
- **测试**：新增正面 `×` 移除且不 emit select；selectedId 高亮与点击 select；展开态点击 select、移除只 remove。

### 任务 8：图片清理纯函数模块与导出策略

- **简报**：`task-8-brief.md`
- **新建/修改**：`frontend/src/utils/image-cleanup.js`、`frontend/src/utils/outfit-compose.js`（迁出 `removeBackgroundMask` 并 re-export）、`frontend/src/__tests__/image-cleanup.spec.js`
- **接口**：常量 `PNG_MAX_BYTES = 5*1024*1024`、`EXPORT_MAX_SIDE = 1600`、`EXPORT_FALLBACK_SIDE = 1000`；`removeBackgroundMask(width, height, rgba, tolerance = 28, refTolerance = 60)`（**位置参数，R1**）；`keepMainSubject(mask, width, height, { minRatio = 0.12 } = {})`（非递归连通域标记，剔除小于最大块 × minRatio 的前景块）；`foregroundBBox(mask, width, height, padding = 0)`；`applyOperation` / `buildManualMask(width, height, ops, upto = ops.length)`（erase/restore 路径圆形/胶囊采样，rect 矩形；restore 只改 manualMask）；`applyMasksToImageData`；`cropToBounds`；`cleanFileName(name)`；`chooseExportSide(currentMaxSide, byteSize, maxBytes)`（<=限制返回原边，超限且 >1000 返回 1000，否则 null）。
- **测试**：60×60 中央大方块 + 3 个 3×3 小前景块；erase/rect/restore 与 upto 撤销重做；透明合成；bbox padding/空前景；命名与导出尺寸策略；保留 `outfit-compose` 原 `removeBackgroundMask` 测试通过。

### 任务 9：图片清理弹窗 `ImageCleanupDialog.vue`

- **简报**：`task-9-brief.md`
- **新建**：`frontend/src/components/ImageCleanupDialog.vue`、`frontend/src/__tests__/image-cleanup-dialog.spec.js`
- **接口**：props `open`、`source`（File/String/null）、`title`（默认 `'清理图片'`）；emits `confirm(File)`、`cancel`；DOM 类 `.cleanup-dialog/.cleanup-title/.cleanup-canvas/.cleanup-status/.cleanup-error/.cleanup-confirm/.cleanup-cancel/.cleanup-tool-eraser/.cleanup-tool-restore/.cleanup-tool-rect/.cleanup-brush/.cleanup-undo/.cleanup-redo/.cleanup-auto/.cleanup-original/.cleanup-keep-main/.cleanup-close`。
- **流程**：`watch([open, source])` 载图（File 用 objectURL；URL 设 `crossOrigin='anonymous'`）；按 `EXPORT_MAX_SIDE` 缩到工作 canvas，`getImageData`；失败/无 source 给错误或提示、确认禁用；自动 `removeBackgroundMask`，`ok=false` 保留原图并提示「自动去底没把握…」；`keepMain` 勾选默认 true，改动重跑自动去底；棋盘格预览 + `applyMasksToImageData`；工具交互含 `touch-action:none`、半透明笔刷圆/选框实时绘制、拖动抬手记 1 条操作、undo/redo、恢复原图；确认时按 bbox+padding 6 裁剪、PNG `toBlob`、超限按 `chooseExportSide` 降到 1000 或报错，生成 `cleanFileName` 的 `image/png` File emit `confirm`；内容为空禁用确认（R4 并在 confirm 复查）。
- **测试**：open=false 不渲染；open=true 标题/工具栏/取消 emit；无 source 或 jsdom 无 Canvas 2D 时显示错误/提示、禁用确认、不崩溃、关闭 emit cancel。

### 任务 10：清理台接入单件表单、批量审核台与编辑已有衣物

- **简报**：`task-10-brief.md`
- **修改**：`frontend/src/components/GarmentForm.vue`、`frontend/src/components/GarmentBatchForm.vue`；新建 `frontend/src/__tests__/garment-form-cleanup.spec.js`；更新 `frontend/src/__tests__/garment-batch-form.spec.js`
- **GarmentForm**：`cleanupOpen`/`cleanupSource`/`ownedPreviewUrl`；有 `preview` 时显示 `.cleanup-btn`「清理图片」，传 `image.value || preview.value`；确认后 revoke 旧 blob、`image=file`、`preview=URL.createObjectURL(file)`，**不再调用** `compressImageFile`；编辑已有衣物用当前图片 URL 打开，保存走 PUT `image`；预览改 `contain`；不改变标签。
- **GarmentBatchForm**：每行 `.row-clean-btn`，点击先 `await row._estimating`（catch）再打开弹窗；确认后 revoke 旧 `row.preview`、`row.file=file`、`row.preview=newURL`（加入 `previewUrls`），不动 `row.edited`/标签；已保存/保存中禁用按钮；缩略图 `contain`；弹窗在模板底部。
- **测试**：stub `ImageCleanupDialog` 提供 `cleanFile` PNG；验证单件/编辑保存提交 PNG 且 `compressImageFile` 只对原图调用一次、批量行清理保留名称并提交 PNG。注意批量测试顶部补 `import { compressImageFile }`，`pickFiles(wrapper, files)` 签名。

### 任务 11：文档同步与全量回归

- **简报**：`task-11-brief.md`
- **创建**：`backend/sql/migrate-2026-12-21-add-layout.sql`（`ALTER TABLE outfit_items ADD COLUMN layout_json TEXT NULL;`）
- **修改**：`docs/specs/API.md`（items 可选 layout 示例/规则/400/响应）、`docs/specs/ARCHITECTURE.md`（`outfit_items.layout_json`、新模块职责）、`docs/specs/SPEC.md`（功能清单）、`README.md`（核心功能、MySQL 升级执行迁移 SQL）
- **回归**：`cd backend; npm test`、`cd frontend; npm run test:unit -- --run`、`cd frontend; npm run build` 全部通过；按设计文档 §6.2 做 6 项浏览器/390px 手动验收。测试数量以实际运行输出为准，不做绝对数断言（设计文档/计划里的「66」基线为旧值，任务 1 后实测 71）。
- **收尾**：调用 `superpowers:requesting-code-review` 技能（其 `code-reviewer.md` 为全分支审查参照）做宽范围审查，再调用 `superpowers:finishing-a-development-branch` 完成收尾。原交接文字提到的 `references/final-review.md` / `references/finishing.md` 在 SDD 技能中不存在，已按实际技能路径更正；不要提交 `start-dev.bat`、`_tmp_skill_export/`。

## 8. 交接执行步骤（给下一位控制者）

1. 进入仓库并确认 `git status`、`git log --oneline -3`（应在 `feat/wardrobe-revamp`、HEAD `ae93f11`，不要动无关脏文件）。
2. 读设计文档、完整计划与 `.superpowers/sdd/2026-12-21-wardrobe-cleanup-canvas/progress.md`（账本首行确认 plan，已记录任务 1 完成与 R1–R5 裁决）。
3. **执行方式固定为 SDD（`superpowers:subagent-driven-development`），不使用 `executing-plans`**：每任务派发全新实现者子代理 → 规格合规审查子代理 → 代码质量审查子代理，两阶段审查均通过才记账本完成。审查者 prompt 模板取自 SDD 技能目录：`implementer-prompt.md`、`spec-reviewer-prompt.md`、`code-quality-reviewer-prompt.md`（位于 `C:\Users\Admin\.codebuddy\plugins\cache\codebuddy-plugins-official\superpowers\4.0.3\skills\subagent-driven-development\`）。
4. 从任务 2 开始：每个任务先记录 BASE（`git rev-parse HEAD`，任务 2 的 BASE = `ae93f11`），把 `task-N-brief.md` 作为实现者唯一需求来源，报告写 `task-N-report.md`；实现者提交后生成审查包并派发全新审查者（先规格合规性、后代码质量），有 Critical/Important 走修复循环，完成后在账本追加 `Task N: complete (commits base7..head7, review clean)`。
5. 审查包可用 PowerShell 直接生成（无 bash）：
   ```powershell
   git log --oneline BASE..HEAD
   git diff --stat BASE..HEAD
   git diff -U10 BASE..HEAD > .superpowers/sdd/2026-12-21-wardrobe-cleanup-canvas/review-BASE7..HEAD7.diff
   ```
6. 若任务简报目录丢失，按完整计划中 `### 任务 N：` 到下一条 `### 任务` 之间抽取即可；不要重派已完成的任务 1。
7. 全部任务完成后执行最终全分支审查与收尾，并把最终交付物同步给用户。

## 9. 关键提醒

- 任务 1 已通过审查，不要重复实现；如果改动 `outfit-layout.js`，需要重新审查并更新账本。
- 任务 4 与任务 8 都会改 `outfit-compose.js`：任务 4 保留 `removeBackgroundMask` 导出，任务 8 才迁移并 re-export。
- 任务 6 与任务 7 都会改 `OutfitView.vue` 与 `CardDeck` 契约，按顺序执行，任务 6 中间态未传 `CardDeck` 新 prop 不影响测试（R2）。
- 清理后的透明 PNG 是核心验收点：任何入口都不得再把清理产物送进 `compressImageFile`。
- 旧搭配、旧不透明 JPG、跨域 URL 报错、5MB 体积上限、移动端 390px 触摸操作均需在任务 11 回归验收中确认。