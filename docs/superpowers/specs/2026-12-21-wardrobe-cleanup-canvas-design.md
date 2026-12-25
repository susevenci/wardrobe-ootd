# 衣柜搭配系统 — 图片清理工作台与自由搭配画布 — 设计文档

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-21 |
| 状态 | 已批准并已实现（任务 1–11 全部完成，2026-12-22） |
| 范围 | `frontend/src`、`backend/src`、`backend/sql`、`docs`、测试 |
| 关联 | `docs/superpowers/specs/2026-12-16-wardrobe-revamp-design.md`、`docs/specs/SPEC.md` / `ARCHITECTURE.md` / `API.md` |

## 1. 意图和背后的原因

用户（项目作者、主要使用者、课程答辩演示者）对现有衣柜项目提出三处不满：

1. **上传后图片不干净**：衣服图片上的品牌文字、水印、杂乱背景去不掉，衣柜和整套图里都还带着。
2. **搭配板不能单独删衣服**：删除入口藏得深，实际只能“清空”整套。
3. **搭配板不能自由摆衣服**：不能拖动、放大缩小、左右翻转；两件上装时合成图只画最外层一件，第一件直接看不到；缩略图还会裁切衣服，观感差。

用户已在三条路线（优化 / 只重写前端 / 换主题重做）中选定 **A. 优化现有项目（局部重构）**：保留现有登录鉴权、SQLite/MySQL 仓储、衣柜 CRUD、批量添加、AI 设置与推荐规则，只重做「图片清理」和「搭配画布」两个模块，并补齐删除入口与视觉观感。

现有代码根因（供建造者定位）：

- `GarmentForm.vue` / `GarmentBatchForm.vue` 选图后只做 `compressImageFile` 压缩并原样上传；`garment-estimate.js` 的去底 mask 仅用于颜色统计，随即丢弃。
- `utils/outfit-compose.js` 的 `composeOutfit` 在合成时临时做边缘泛洪去底，只能去掉与图片边缘连通的纯色背景；文字/水印不属于背景，会保留；且 `for (const slot of DRAW_ORDER)` 只取 `list[list.length - 1]`，同部位内层衣服不会绘制。
- 合成是固定区域自动排版（`computeLookLayout`），没有任何位置/缩放/翻转数据；`outfit_items` 仅有 `sort_order`。
- `CardDeck.vue` 的“移除”只在展开态的 `slide-card` 底部；收起态、`LookPreviewCard` 画布、衣柜点选（`GarmentCard` 的 `selectable` 只会 `emit('toggle')` → `OutfitView.addGarment`，只加不减）都没有删除入口。
- `CardDeck.vue`、`OutfitDeckOverlay.vue`、`GarmentCard.vue` 多处以 `object-fit: cover` / `background-size: cover` 展示 3:4 缩略图，会裁掉衣服边缘。

## 2. 目标 / 非目标 / 反目标

### 目标

- **G1 图片清理工作台**：上传前/编辑已有衣物时，可在浏览器内对衣服图做「自动去底 + 只保留主体（剔除零散文字、水印） + 橡皮擦/恢复/框选删除 + 撤销/重做」，导出一张透明底 PNG 作为衣物图保存。单件添加、批量添加审核台、编辑已有衣物三个入口都要能进入同一个清理台。
- **G2 自由搭配画布**：把搭配板顶部预览升级为可交互画布；每件衣物是独立图层，默认全部可见（包括同部位的多层衣服）；支持选中、拖动、缩放、水平翻转、调整层序、重置位置、删除。
- **G3 删除入口补齐**：画布选中删除、卡组收起态常驻删除按钮、卡组展开态保留“移除”、衣柜点选改为“加入/移出”切换；不再只能靠“清空”。
- **G4 布局持久化**：每件衣物在搭配中的位置/缩放/翻转随搭配存入数据库；旧搭配（无布局数据）仍能正常打开并按自动排版展示。
- **G5 一致导出与预览**：搭配板、下载的整套 PNG、“我的搭配”列表缩略图使用同一套布局数据，所见即所得。
- **G6 观感修正**：透明底图不再带白底方块；衣物缩略图改为完整显示不裁切；选中态、手柄、移动端触控可用。

### 非目标

- 不做 AI 图像编辑 / AI 一键去水印 / AI 真人试穿；不接第三方抠图模型或付费 API。
- 不引入新的前端 npm 依赖（不引 Fabric.js / Konva / 抠图模型库）。
- 不做旋转、手动裁剪框、跨部位任意层级（z-index 自由调整）——层序仍按「部位优先级 + 同部位层栈顺序」决定；旋转/裁剪留待后续。
- 不改推荐规则、AI 设置、认证、衣柜 CRUD 的核心契约；不重写整套视觉设计系统。

### 反目标

- 不把清理后的透明 PNG 再经 `compressImageFile` 转成 JPEG（会丢 alpha、变白底）。
- 不自动改写用户已有衣物图片；只有用户在清理台点「使用清理后的图片」并保存后才替换。
- 不破坏已保存搭配、旧浏览器本地数据、现有 1+3 卡组（收态卡堆 + 展开滑动 + 桌面滚轮切换）的交互。
- 不把 `layout_json` 变成必填；不能破坏 `POST /api/outfits`、`PUT /api/outfits/:id` 现有 payload 的兼容性。
- 不因为 Canvas 跨域/自动抠图失败而阻塞上传：失败时仍可保留原图或手动清理。

## 3. 约束

- 前端 Vue 3 `<script setup>` + 纯 JS；后端 Node + Express；本地默认 SQLite（Node 内置 `node:sqlite`），线上可选 MySQL；前后端测试栈 Vitest（前端 @vue/test-utils + jsdom，jsdom 无真实 Canvas 2D）。
- 上传中间件 `multer` 限制 `image/*`、单文件 ≤ 5MB；`POST/PUT /api/garments` 已支持用 `image` 字段替换图片，替换图片无需新增接口。
- Canvas `getImageData` 需要图片可跨域：`img.crossOrigin = 'anonymous'`；后端 CORS 已覆盖 `/uploads`。读取像素被 taint 时，清理台需提示改选本地原图，不得静默失败。
- SQLite 现有本地库 `backend/data/wardrobe.db` 已存在，`CREATE TABLE IF NOT EXISTS` 不会补列，必须做自动 `ALTER TABLE` 迁移。
- 现有测试（前端 66 个、后端 51 个）中与旧自动合成/序列化/卡组 DOM 相关的断言会随设计调整，需同步更新，其余必须保持通过。
- 既有产品约束（用户此前明确要求）：搭配板保留 1+3 方案——收起时叠层展示、展开时按内搭/中间层/外套分层，桌面端支持鼠标滚轮切换衣服；不接受写死的展示形式。
- 上传清理后的 PNG 可能大于原 JPEG：导出最长边 1600px，若导出 blob > 5MB 再降到最长边 1000px 重试，仍超限则提示用户。

## 4. 实现方案

### 4.1 总路线（用户已选定）

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 局部重构（优化现有项目）** | 保留后端、数据库、登录、衣柜、批量添加、推荐与测试；重做图片清理与搭配画布；`outfit_items` 增 `layout_json` | 改动集中在两个模块 + 少量后端字段；复用全部既有资产；风险最低；契合“按真实反馈迭代”的答辩叙事 | **用户选定** |
| B. 保留后端、重写前端 | 前端全部推倒 | 工作量大，易弄坏已跑通的批量添加/AI 设置/推荐流程 | 未采用 |
| C. 换主题重做 | 重新选题、重新设计库表 | 丢失全栈骨架与测试，课程交付风险最高；问题只是三个具体能力缺失 | 未采用 |

### 4.2 图片清理

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 本地 Canvas 清理台** | 浏览器内泛洪去底 + 保留最大主体剔除零散文字 + 手动橡皮擦/恢复/框选 + 导出透明 PNG | 免费、离线、不依赖 Key、不改衣服细节；复杂背景需手动擦几下；可在课程答辩讲清算法 | **本设计选定（推荐）** |
| B. 接 AI 图像编辑 API | 后端代理调用多模态图像编辑模型，提示“去掉背景和文字” | 复杂背景省事；但花钱、慢、模型可能改动衣服细节、依赖 Key 与网络，不适合作为核心闭环 | 未采用（可作未来可选项） |
| C. 引入前端抠图模型库 | 如浏览器端分割模型 | 自动抠图更聪明；但模型体积大、首次加载慢、部署成本高，且不负责去水印文字 | 未采用 |

### 4.3 搭配画布

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 原生 DOM 画布 + Canvas 导出** | 每件衣服是绝对定位的 DOM 元素（`left/top/width/height + transform`），指针事件做拖动/缩放手柄；纯函数计算坐标，导出/列表用同数据在 Canvas 重绘 | 零新依赖；命中测试、选中态、无障碍、触控都简单；样式与导出易对齐；测试友好 | **本设计选定（推荐）** |
| B. 引入 Fabric.js / Konva | 现成画布对象模型与变换控件 | 功能全、开发快；但新增依赖、包体变大，答辩要额外解释第三方库，且与现有层栈/测试模型集成成本不低 | 未采用 |
| C. 仅扩展自动排版 + 滑杆微调 | 保留固定排版，给每件加 x/y/缩放滑杆 | 改动最小；但不满足“自由拖动”，体验依旧生硬 | 未采用 |

### 4.4 布局持久化

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. `outfit_items.layout_json`** | 每条搭配项存自己的布局 JSON：`{ x, y, scale, flipH }`，`NULL` 表示自动排版 | 布局天然属于搭配项；`replaceItems` 全量替换逻辑不变；旧数据 `NULL` 自动兼容；SQLite/MySQL 都只需一个可空 TEXT 列 | **本设计选定（推荐）** |
| B. `outfits.layout_json` 整版存 | 在搭配主表存整版布局映射 | 改单品要读写整版 JSON，与 `outfit_items` 关联弱；表设计不如 A 自然 | 未采用 |
| C. 存 localStorage | 前端按 outfitId 缓存布局 | 不改后端；但换设备/浏览器丢失，不符合“数据库持久化”的课程要求 | 未采用 |

## 5. 详细规格

### 5.1 图片清理工作台

#### 5.1.1 入口与数据流

新增一个可复用弹窗组件（建议 `frontend/src/components/ImageCleanupDialog.vue`），由调用方传入待处理图片源，确认后通过事件返回清理后的 PNG `File`。

三个入口：

1. **单件添加/编辑**（`GarmentForm.vue`）：选图后预览区下方增加按钮「清理图片」，点击打开清理台（传入压缩后的 `image` File；编辑已有衣物未另选图时传入当前图片 URL）。确认后：`image.value = cleanedFile`，`preview.value = URL.createObjectURL(cleanedFile)`（记得 revoke 旧 blob URL）。
2. **批量审核台**（`GarmentBatchForm.vue`）：每行缩略图/操作区增加「清理」小按钮，打开清理台处理 `row.file`；确认后更新 `row.file` 与 `row.preview`（revoke 旧 URL）。
3. **编辑已有衣物**（同入口 1 的编辑态）：清理后保存走现有 `PUT /api/garments/:id`（带 `image` 字段）；后端已支持替换 `image_url`，无需新接口。

数据流约束：

- 输入先经 `compressImageFile` 缩到最长边 ≤1600px、JPEG 质量 0.85（复用现状）；清理台在压缩结果上工作，输出为透明 PNG `File`，**不得再送入 `compressImageFile`**。批量/单件保存仍用同一字段名 `image` 上传。
- 清理只改图片，不改名称/部位/颜色/季节/场合/层级，也不触碰 `edited` 标记；已填好的标签保持不变。
- 批量审核台注意竞态：`addFiles` 里 `compressImageFile` 完成前 `row.file` 还是原图；清理按钮在 `row._estimating` 未完成时应禁用，或清理确认后以清理结果为准且不会被估算任务回写覆盖（建造者必须二选一处理）。
- 弹窗需在移动端可用（宽度自适应、弹窗内容可纵向滚动）。

#### 5.1.2 自动去底与主体保留（纯函数，便于单测）

新增 `frontend/src/utils/image-cleanup.js`，将原 `outfit-compose.js` 中的 `removeBackgroundMask` 算法迁入（保留原函数签名与语义，`outfit-compose.js` 可按需 re-export 以兼容旧测试）。

1. **`removeBackgroundMask(width, height, rgba, { tolerance = 28, refTolerance = 60 } = {})`**
   - 沿用现有算法：检查四角颜色是否一致（差值 ≤40）→ 取四角均值作为参考背景色 → 从四条边泛洪（4 邻域；`alpha < 16` 直接视为背景；相邻像素与当前像素差 ≤ tolerance 且与参考色差 ≤ refTolerance）→ 背景占比 <4% 或 >90% 视为不可靠，返回 `{ ok: false, mask: null, bbox: null }`；否则返回 `{ ok: true, mask, bbox }`（`mask[i] = 1` 表示背景/透明）。
2. **`keepMainSubject(mask, width, height, { minRatio = 0.12 } = {})`**
   - 对前景像素（`mask[i] === 0`）做 4 邻域连通域标记（BFS/并查集，迭代实现避免递归爆栈）。
   - 最大连通域面积为 `maxArea`；面积 `< maxArea * minRatio` 的前景连通域全部改记为背景（`mask[i] = 1`）。
   - 这样与衣服主体不相连的品牌字、水印、吊牌小字、零散噪点会被整块剔除；与衣服相连的残留由用户用橡皮擦处理。
   - 返回新的 mask（不原地修改入参也可，建造者定）。
3. **`foregroundBBox(mask, width, height, padding = 0)`**
   - 计算非背景像素的包围盒（`x, y, w, h`），`padding` 可正可负，结果裁到画布范围；全为背景时返回 `null`。
4. **`resolveBoard...`** 不在此模块（见 5.2）。
5. 手动遮罩与历史操作（纯函数）：
   - 维护两份 mask：`baseMask`（自动去底 + 主体保留的结果）与 `manualMask`（用户手动擦掉/框选删除的像素，1 表示擦掉）。最终透明判定：`baseMask[i] === 1 || manualMask[i] === 1`。
   - 操作类型：`{ type: 'erase', points: [{x, y}...], radius }`（橡皮擦，把路径覆盖的圆/胶囊区域写入 `manualMask = 1`）；`{ type: 'restore', points, radius }`（恢复，把路径区域写回 `manualMask = 0`，只撤销手动擦除，不复活自动去底的背景）；`{ type: 'rect', x, y, w, h }`（框选删除，`manualMask = 1`）。
   - 历史：保存操作数组 `ops` 与游标 `cursor`；撤销/重做通过从 `baseMask` 副本重放 `ops[0..cursor)` 得到 `manualMask`。新操作会截断重做栈。
   - 「重新自动去底」：重新对原图跑去底 + 主体保留，重置 `baseMask` 并清空 `ops`；「恢复原图」：`baseMask` 全 0、清空 `ops`，显示原图不透明，交给用户纯手动擦除（用于自动去底没把握/非纯色背景）。
6. **编辑器工作流程**：
   - 载图：`img.crossOrigin = 'anonymous'` 加载 → 画到工作 Canvas（最长边 ≤1600px；若源本身就是 File，可直接用压缩后的 File）→ `getImageData`。`SecurityError`（跨域污染）时弹窗内提示「图片来自网络，无法读取像素；请重新选择本地原图」并禁用清理，只保留取消/关闭。
   - 自动处理：调用 `removeBackgroundMask`；`ok=false` 时把 `baseMask` 置全 0，提示「自动去底没把握，已保留原图，可用橡皮擦手动清理」。
   - `ok=true` 且「只保留最大主体」勾选（默认勾选）时应用 `keepMainSubject`；随后重算主体包围盒用于导出裁剪（编辑预览仍显示完整画布，方便对照被剔除的文字残余）。
   - 预览 Canvas：棋盘格 CSS 背景上叠加当前透明结果（`ImageData` alpha 置 0），不需要每次都生成新 PNG；重绘用 `requestAnimationFrame` 节流（建造者决定细节）。
   - 工具栏：工具切换 `橡皮擦`（默认）/ `恢复` / `框选删除`；笔刷大小滑块（按工作图像素计，建议 8–120px，默认 36）；`撤销` / `重做`；勾选框 `只保留最大主体`（改动后重新自动去底）；`重新自动去底`；`恢复原图`；底部 `取消` / `使用清理后的图片`。
   - 指针交互：Pointer Events 统一鼠标/触摸；拖动过程中在预览上画半透明笔刷圆或选框；一次按下到抬起记为 1 条操作；禁用页面滚动（`touch-action: none`）。
   - 底部按钮在无水印可清理/内容被擦空时禁用并给出状态文案；确认中显示处理中状态。

#### 5.1.3 导出规格

- 确认时：按 `baseMask | manualMask` 生成最终 RGBA（透明像素 RGB 可保留原值、alpha=0）→ 用 `foregroundBBox(..., padding = 6px)` 裁剪（抹掉四周空白，缩略图更饱满）；若 `bbox` 为空则不允许确认。
- 输出 Canvas 的宽高 = bbox 宽高（最长边不超过 1600，若原工作图更大已有缩放）；`canvas.toBlob(resolve, 'image/png')`。
- 生成 `File`：文件名 `${原名去扩展名}-clean.png`，`type: 'image/png'`。
- 若 `blob.size > 5MB`（后端 multer 上限），把结果整体等比缩到最长边 1000px 再导出一次；仍 >5MB 则报错「清理后的图片过大，请换一张原图」。
- 输出只要透明底 PNG；不要求额外保存原图副本（与现有替换图片行为一致：后端会保存新文件并更新 `image_url`，旧文件不删）。

#### 5.1.4 清理台的测试

- `frontend/src/__tests__/image-cleanup.spec.js`（纯函数，不依赖真实 Canvas）：
  - `removeBackgroundMask`：白底黑方块（沿用现有用例）；整图纯色返回 `ok=false`。
  - `keepMainSubject`：构造 60×60 图：中央大前景方块 + 周围 3 个互不相连的小前景块（模拟文字/水印）；保留主体后小块全部变为背景、大块还在、bbox 不覆盖小块。
  - 操作重放：erase/restore/rect 对 `manualMask` 的影响；撤销/重做/新操作截断重做栈；restore 不会恢复 `baseMask=1` 的区域。
  - `foregroundBBox`：带 padding、空前景返回 null。

### 5.2 自由搭配画布

#### 5.2.1 虚拟坐标系与默认盒子

新增纯逻辑模块 `frontend/src/utils/outfit-layout.js`，画布使用固定虚拟坐标系（与现有合成图一致）：

- `STAGE = { W: 750, H: 1000 }`，宽高比 3:4，所有布局数值都相对此坐标系。
- 各部位默认盒子（未缩放时的基准尺寸与中心点，单位：虚拟像素）：

| 部位 slot | 盒宽 w | 盒高 h | 中心 x | 中心 y |
| --- | --- | --- | --- | --- |
| `top` 上装 | 420 | 420 | 375 | 290 |
| `bottom` 下装 | 330 | 480 | 375 | 650 |
| `shoes` 鞋履 | 360 | 180 | 375 | 900 |
| `accessory` 配饰 | 170 | 170 | 625 | 150 |

  说明：上装盒子底边到 y=500，压住下装顶边 y=410（叠穿感）；鞋履底边 y=990、顶边 y=810 覆盖下装底边 y=890；配饰在右上角。衣物图片在自己的盒子里 `object-fit: contain` 居中完整显示（不裁切、不变形）。

- 绘制层级（由下到上）：`accessory` → `bottom` → `top` → `shoes`；同部位内按层栈顺序（`sort_order` 升序，越大越靠外/越靠上）。解析列表按此顺序排好后，DOM 直接以排序下标 + 1 作为 `z-index`（Canvas 按同一顺序绘制），避免层数多时跨部位 z 值冲突；选中项不永久抬高层级（句柄可独立定位）。

#### 5.2.2 自动排版（解决“两件衣服只看到一件”）

`layout` 数据（缺省即自动排版）：

```js
{ x: 375, y: 290, scale: 1, flipH: false } // x/y 为盒子中心（虚拟像素），scale 相对基准盒子
```

自动排版算法 `autoLayoutForSlot(slot, index, total)`（`index` 为层栈内序号，0 = 最内层）：

- `factor = 1 / (1 + 0.3 * (total - 1))`（1 件 =1；2 件≈0.769；3 件≈0.625）
- 盒宽/盒高按 `factor` 缩小，等效于 `scale = factor`
- 水平错开步长 `step = 基准盒宽 * factor * 0.55`
- `x = 中心x + (index - (total - 1) / 2) * step`，`y = 中心y`，`flipH = false`
- 同部位所有衣服都按此规则错开，因此 2 件上装会左右各露出一半以上，3 件依次叠开；不同部位沿用上表位置关系（上装压腰、鞋在裤脚前）。

规则：

- `resolveBoardItems(board)`（或等价函数）把 `board`（`{ top: [...], bottom: [...], shoes: [...], accessory: [...] }`，每项可带或不带 `layout`）解析为绘制列表：对每个 item，
  - 若 `item.layout` 通过合法性校验（见 5.2.3）→ 用该值；
  - 否则 → 用它在所属部位层栈里的 `autoLayoutForSlot(slot, index, total)`（注意 `total` 是该部位全部项数量，包括其他已自定义布局的项）；
  - 统一附加：`slot`、`garment`、`z`（按 5.2.1 的绘制顺序编号）。
- 解析结果按 z 升序返回，供 DOM 画布与 Canvas 导出共用。
- 加入新衣物（`addToSlot`）不修改其他已有 `layout`；新项默认无 `layout` → 自动排版，会立刻可见。
- 删除某件后其余项若无显式 `layout` 会按新 `total` 自动重排（这是预期行为）；有显式 `layout` 的保留原位。
- `moveInSlot` 调序后：显式 `layout` 的项目保持 x/y/scale/flipH 不变，层级 z 随层栈顺序变化。
- 首次拖动/缩放/翻转一件当前为自动排版的衣物时，以它的**当前有效布局**（`resolveBoardItems` 算出的 `x/y/scale/flipH`）作为起始值写入显式 `layout`，避免一碰就跳位；只点了「左右翻转」也先把当前有效布局固化为显式 `layout` 再翻转 `flipH`。

#### 5.2.3 数据形状、校验与持久化

- 前端 item 对象：`{ id, name, image_url, ..., layout?: { x, y, scale, flipH } }`。
- 合法性（`normalizeLayout` / `clampLayout`）：
  - `x`、`y`、`scale` 必须是有限数字；`flipH` 必须是布尔值（缺失按 `false` 处理）。
  - 范围：`x ∈ [0, 750]`、`y ∈ [0, 1000]`、`scale ∈ [0.2, 3]`；越界数值 clamp 到边界。
  - 前端保存/拖拽结束前调用 clamp；后端对非法类型/越界返回 400。
  - 任一字段缺失或非法 → 视为无效 layout，回退自动排版（不让旧数据/坏数据把画布搞崩）。
- 序列化：`serialize(board)` 输出每项 `{ garmentId, slot, sortOrder, layout }`，`layout` 为 `null` 或规范化对象。
- 反序列化：`deserialize(items)` 读取后端返回的 `layout`，合法则挂到 item 上，否则不挂（自动排版）。
- 后端：
  - `outfit_items` 新增列 `layout_json`（SQLite `TEXT NULL`；MySQL `TEXT NULL` 或 `JSON`）。`replaceItems` 插入 `layout_json`；`listItems` 原样返回。
  - `outfit.service.js`：`toRepoItems` 将 `it.layout` 规范化为 JSON 字符串（`null` 存 `NULL`）；`decorate` 将 `layout_json` 解析为 `layout` 对象返回（解析失败/为空 → `null`）；`validateItems` 校验可选 `layout`：
    - 缺省/`null` 允许；
    - 存在时必须是普通对象，`x/y/scale` 为有限数字且在范围内，`flipH` 为布尔（可缺省为 false）；不接收其他键（白名单只存 `{x,y,scale,flipH}`，序列化后长度需 < 200 字节）；不合法抛 400。
  - 仓储三端同步：`memory.js` 原样保存字段；`mysql.js` SQL 增加列；`sqlite.js` SQL 增加列。
  - **SQLite 迁移**：`openSqlite` 建表后执行 `PRAGMA table_info(outfit_items)`；若不存在 `layout_json` 列则 `ALTER TABLE outfit_items ADD COLUMN layout_json TEXT`。对现有 `backend/data/wardrobe.db` 自动生效。
  - **MySQL 迁移**：`backend/sql/init.sql` 的 `outfit_items` 建表语句加 `layout_json TEXT NULL`；README 部署说明补充对已有库执行 `ALTER TABLE outfit_items ADD COLUMN layout_json TEXT NULL;`（也可放一个 `backend/sql/migrate-*.sql` 文件，建造者定）。
  - 更新 `docs/specs/API.md`：搭配 items 示例加入可选 `layout`，说明缺省自动排版；`ARCHITECTURE.md` 的 `outfit_items` 表字段同步。

#### 5.2.4 可交互画布组件（`OutfitStage.vue`，新建）

- 入参：`board`、`name`（下载文件名用）、可选 `selectedId`（v-model:selected）。
- 事件：`update-layout`（slot, garmentId, layout）、`remove`（slot, garmentId）、`move`（slot, from, to）、`reset-layout`（slot, garmentId）、`reset-all-layout`。由 `OutfitBoard`/`OutfitView` 统一修改 `board`。
- 渲染：
  - 容器 `.stage`：`aspect-ratio: 3/4; position: relative; overflow: hidden; border-radius: 18px;` 背景暖米色（延续现有 `--brand-soft`/`#f6f2ec` 体系）。
  - 每个 item 一个 `.stage-item`（`position: absolute`，`transform-origin: center`）：
    - `left: (x / 750 * 100)%`、`top: (y / 1000 * 100)%`
    - `width: (基准宽 * scale / 750 * 100)%`、`height: (基准高 * scale / 1000 * 100)%`
    - `transform: translate(-50%, -50%) scaleX(flipH ? -1 : 1)`
    - `z-index` 来自解析列表
    - 内部 `<img :src="resolveImageUrl(image_url)" draggable="false">`，`width/height:100%; object-fit: contain; user-select:none; pointer-events:none`（事件绑在 `.stage-item` 上）。
  - 所有 item 都渲染（不再只画最外层）；未清理的旧图若带白底，仍可正常显示/移动。
  - 空状态：沿用引导文案「还没有衣物，从左侧衣柜点选加入，拼出整套搭配」。
- 选中与交互（Pointer Events）：
  - `pointerdown` 在 item 上：选中该项；若按在缩放手柄上进入缩放，否则进入拖动；`setPointerCapture`；记录起始指针位置、起始 layout、stage 宽高。
  - 拖动：`dx = (e.clientX - startX) / stageRect.width * 750`，`dy = (e.clientY - startY) / stageRect.height * 1000`；`layout = clampLayout({ ...start, x: start.x + dx, y: start.y + dy })`；实时更新（或组件内 draft 实时渲染、抬手时 emit，建造者定，但拖动过程必须有实时视觉反馈）。
  - 缩放：拖右下角圆形手柄，按「当前指针到项中心的距离 / 起始距离」乘 `start.scale`，clamp 到 `[0.2, 3]`；中心不变。
  - `pointerup` / `pointercancel`：释放捕获；若 layout 有变化则 emit `update-layout`（一次手势只提交一次最终值）。
  - 点画布空白处：取消选中。
  - 触摸：item 与手柄设 `touch-action: none`，保证拖动不滚动页面；手柄点击热区 ≥ 28px。
  - 键盘：画布容器可聚焦；选中项时 `Delete`/`Backspace` 删除、方向键平移（每次 4 虚拟像素）、`Escape` 取消选中；焦点在输入框时不拦截（组件只在画布聚焦时处理）。
- 选中态与工具条：
  - 选中项：显示品牌色虚线轮廓 + 右下角缩放手柄（品牌色圆点）；不改变图像内容。
  - 选中项附近/画布上方显示工具条（移动端可固定到画布下方）：`{{名称}}` + 按钮：`左右翻转`、`缩小`/`放大`（每次 ×0.9 / ×1.1，便于无手柄场景与键盘可达）、`往里一层`/`往外一层`（emit `move`，复用层栈顺序）、`重置位置`（清除该项 layout → 回自动排版）、`删除`（emit `remove`）。
  - 画布右上角常驻按钮：`自动排版全部`（清除所有 layout → emit `reset-all-layout`）、`下载整套图`。
  - 下载：新增 `OutfitStage` 暴露 `toBlob()`（内部用 `composeOutfit` 重绘）或复用 `LookPreviewCard` 的下载逻辑；导出的 PNG 与画布同布局同层级。文件名沿用 `搭配-${name || '我的搭配'}.png`。
- 把原 `LookPreviewCard` 的“展开 N 件”入口保留：可放在画布工具栏/下方，触发 `OutfitDeckOverlay`（全套卡片浏览）。或者由 `OutfitBoard` 保留原胶囊。测试同步调整；只要入口可达即可。`LookPreviewCard.vue` 可被 `OutfitStage.vue` 取代（或合并），不要同时保留两套画布造成重复。

#### 5.2.5 删除 / 加入入口（`OutfitBoard.vue`、`CardDeck.vue`、`OutfitView.vue`、`GarmentCard.vue`）

1. **画布**：选中项工具条「删除」+ 键盘 Delete/Backspace → `OutfitBoard` emit `remove` → `OutfitView.removeItem(slot, id)`（已有 `removeFromSlot`）。
2. **部位卡组 `CardDeck.vue`**：
   - 收起态正面卡片（`.deck-card.front`）右上角常驻一个 `×` 删除按钮（不用展开、不用滚轮翻到就能点），`@click.stop` emit `remove(front.id)`，`aria-label="移除{名称}"`，样式小圆按钮、不遮挡衣服主体。
   - 展开态 `slide-card` 的「移除」按钮保留（改成更显眼也可以）。
   - 卡组卡片增加选中联动：点击卡片（正面或展开卡）→ emit `select`；`selectedId` 与画布选中项互相同步（`OutfitBoard` 内部持有 `selectedId`，向下传给 `OutfitStage` 和 `CardDeck`）；若选中的不在当前正面，卡组切到对应层（可选，建造者实现时保证选中项高亮即可）。
3. **衣柜点选区**（`OutfitView.vue` 的 `picker`）：每个 `GarmentCard` 传 `:selected="isSelected(g)"`；点击改为 `toggleGarment(g)`：
   - 若该衣服已在 `board` 中（任意部位）→ `removeFromSlot(board, g.slot, g.id)`；
   - 否则 → `addToSlot(board, g.slot, g)`；
   - 已加入的卡片继续显示 ✓（可加文案提示「再点一次移出」）。
4. **清空**：保留现有「清空」按钮，行为不变（重置 `board`、editingId、name）；可加 `confirm` 但非必需。
5. 删除单件后，计数徽标、层数徽标、空状态、卡组、画布实时更新。

#### 5.2.6 合成图 / 列表缩略图适配

- 改造 `frontend/src/utils/outfit-compose.js`：
  - 新增/复用 `resolveBoardItems`（来自 `outfit-layout.js`）得到带有效 layout 与 z 的绘制列表，`composeOutfit(board, { width, height, resolveUrl })` 遍历**全部** item（不再只取 `list[list.length - 1]`），按 z 升序绘制。
  - 每个 item 的绘制：按虚拟布局换算到目标像素（`kx = width / 750`, `ky = height / 1000`）；目标盒中心 = `(x*kx, y*ky)`，盒宽高 = `baseW * scale * kx`、`baseH * scale * ky`；图片以 contain 方式居中放入盒中；`flipH` 时以盒中心水平镜像（`ctx.translate(cx, cy); ctx.scale(-1, 1); ...; ctx.restore()`）。
  - 透明底图判定与兼容：加载图片后检测四角像素 alpha（`hasTransparentCorners(img)`，任一 corner alpha < 16 即认为是清理后的透明 PNG）→ 直接绘制保留 alpha；否则（旧 JPG/不透明图）沿用现有 `cutoutImage` 启发式去底，失败时退化为白底圆角卡片模式（保持现有行为，不报错）。任何跨域 taint 时按旧逻辑退化。
  - 背景、圆角、阴影沿用现有暖色风格；可保留 `removeBackgroundMask`、`cutoutImage` 等原导出以免破坏引用。
  - `boardFromItems(items)` 需保留后端返回的 `layout` 字段（当前实现会丢失）；`OutfitListView.vue` 的 `OutfitLookCanvas :board="boardFromItems(o.items)"` 即自动使用保存的布局。
  - 删除/废弃旧的固定 `computeLookLayout` 依赖（可保留函数但新合成不再使用；相关旧单测更新为测新布局函数）。
- `OutfitBoard.vue`：顶部由 `OutfitStage` 取代 `LookPreviewCard`；下方保留四个 `CardDeck`（1+3 叠穿卡组 + 滚轮切换不变）；保留 `OutfitDeckOverlay`「展开 N 件」入口；`selectedId` 在 `OutfitStage` 与 `CardDeck` 间同步。
- `OutfitView.vue`：
  - `board` 的数据流不变（仍是 `{top,bottom,shoes,accessory}` 数组），仅 item 多了可选 `layout`；
  - 新增 `updateItemLayout(slot, garmentId, layout)` → 更新对应 item 的 `layout`（不可变更新，返回新 board）；`resetItemLayout` / `resetAllLayouts` 删除 `layout` 属性；`moveItem`、`removeItem` 沿用现有纯函数；
  - loading 已保存搭配 / 推荐载入的 board 同样兼容。

#### 5.2.7 视觉修正

- 衣柜 `GarmentCard.vue`、卡组 `CardDeck.vue`、`OutfitDeckOverlay.vue`、批量审核台 `GarmentBatchForm.vue` 的缩略图：由 `background-size: cover` / `object-fit: cover` 改为完整展示（`<img>` + `object-fit: contain`，或 `background-size: contain; background-position: center; background-repeat: no-repeat`），背景保留浅暖色；透明 PNG 的棋盘格只出现在清理台编辑区，列表/画布用浅暖背景即可。
- 搭配画布整体：暖米色舞台 + 细腻圆角；不要给每件衣服套白色方形边框（透明底图直接悬浮）；选中态只显示轮廓与手柄；工具条按钮小圆角、移动端可换行；保留当前 `--brand` 色系。
- 保持 `prefers-reduced-motion` 的处理习惯。

## 6. 测试与验收

### 6.1 自动化测试

- 前端新增：
  - `image-cleanup.spec.js`（5.1.4 所列）。
  - `outfit-layout.spec.js`：`autoLayoutForSlot`（2 件上装中心 x 不同、都在 750×1000 内、`scale≈0.769`）；`resolveBoardItems` 同时保留自定义 layout 与自动 layout；`clampLayout` 边界；绘制顺序（accessory < bottom < top < shoes，同部位外层更高）；`normalizeLayout` 拒绝坏数据回退。
  - `outfit-stage.spec.js`（jsdom；PointerEvent 不可用时可抽交互数学为纯函数测，组件层至少覆盖）：渲染全部 item（2 件上装 = 2 个 `.stage-item`）；点击选中显示工具条；点「左右翻转」emit `update-layout` 且 `flipH` 取反；点「删除」emit `remove`；点「重置位置」emit `reset-layout`；点「自动排版全部」emit `reset-all-layout`；空状态文案。
  - `image-cleanup-dialog.spec.js`（可选，用最小 canvas mock 或仅测打开/取消/按钮禁用态）。
- 前端更新：
  - `outfit-board.spec.js`：`serialize` 现在包含 `layout: null`（或显式 layout 原样输出）；`deserialize` 还原 layout；新增删除/切换加入移出相关（若纯函数无改动则保持）。
  - `look-preview-card.spec.js` / `outfit-board-ui.spec.js` / `outfit-deck-overlay.spec.js`：随组件结构更新，仍断言“收起态可单件删除、展开态可调序/移除、展开弹层可用、空状态正常”。
  - `outfit-compose.spec.js`：覆盖 `resolveBoardItems` 驱动的多件绘制布局与 `hasTransparentCorners`（或等价纯函数）。
- 后端新增/更新：
  - `tests/outfits.test.js`：创建/更新搭配带 `layout` → 详情原样返回；不带 `layout` → `null`；非法 layout（非数字、越界、非布尔 flipH）→ 400。
  - `tests/sqlite-repository.test.js`：`replaceItems/listItems` 持久化 `layout_json`；重建一个**旧 schema**（无 `layout_json` 列）的临时 SQLite 库后 `openSqlite` 能自动补列且旧行可读。
  - memory 仓储相关测试自然覆盖。
- 回归目标：前端与后端原有测试在适配后全部通过；不引入新依赖。

### 6.2 手动 / 浏览器验收清单

1. **图片清理**：上传一张带纯色背景 + 品牌文字/水印的衣服图 → 打开清理台 → 背景变棋盘格、零散文字消失 → 用橡皮擦擦掉与衣服相连的残留 → 使用清理后的图片 → 保存 → 衣柜卡片无文字白底 → 搭配画布/下载 PNG/“我的搭配”缩略图均无文字。
2. **清理兜底**：上传一张花色复杂背景图 → 提示自动去底没把握 → 可用橡皮擦/框选手动擦除；跨域 URL 打开编辑清理 → 有清晰错误提示且不崩溃。
3. **自由画布**：同部位加 2 件上装 + 下装 + 鞋 + 配饰 → 画布上 5 件全部可见（两件上装错开）→ 分别拖动、手柄放大缩小、左右翻转 → 保存 → 刷新/重新编辑 → 位置、缩放、翻转保持；下载 PNG 与画布一致；“我的搭配”缩略图一致。
4. **删除入口**：画布选中删除、卡组收起态 ×、卡组展开态移除、衣柜点选切换移出，均能单独移除一件；无需清空。
5. **兼容**：旧搭配（无 layout）打开自动排版正常；旧衣物图（不透明 JPG）在画布/合成图仍能显示（按旧启发式去底或卡片退化）；推荐页“载入搭配板”后画布正常；批量添加、AI 设置不回归。
6. **移动端**：宽 390px 视口下，画布完整显示、可触摸拖动/缩放/删除，拖动时页面不跟着滚；卡组仍可左右滑动/滚轮（桌面）。

## 7. 实施顺序与文件清单（建议）

1. **数据与布局基础**：`frontend/src/utils/outfit-layout.js` + 单测；`outfit-board.js` 序列化；后端 `sqlite.js` 迁移、三端仓储、`outfit.service.js`、`sql/init.sql`、API 测试。
2. **自由搭配画布**：新建 `OutfitStage.vue`；改造 `OutfitBoard.vue`、`OutfitView.vue`、`CardDeck.vue`、`GarmentCard.vue`、`outfit-compose.js`、`OutfitLookCanvas.vue`、`OutfitListView.vue`；删除入口与视觉修正；组件/合成图测试。
3. **图片清理工作台**：`frontend/src/utils/image-cleanup.js` + 单测；新建 `ImageCleanupDialog.vue`；接入 `GarmentForm.vue`、`GarmentBatchForm.vue`、`GarmentCard.vue`/`WardrobeView.vue` 编辑入口；清理台测试。
4. **回归与文档**：跑通前后端全部测试；手动验收清单；更新 `README.md`、`docs/specs/API.md`、`docs/specs/ARCHITECTURE.md`、`docs/specs/SPEC.md`（如涉及）；如做浏览器 E2E 截图确认。

## 8. 留给建造者决定的部分

- 新增文件/组件的具体命名与拆分（`ImageCleanupDialog` / `OutfitStage` 内部是否再拆子组件）、CSS 类名与具体视觉参数（圆角、阴影、动画时长）。
- 清理台内部的 Canvas 实现细节（单 Canvas 还是分层 Canvas、`requestAnimationFrame` 节流、历史记录是否存压缩快照）、笔刷路径采样密度；指针事件驱动/组件测试在 jsdom 下的具体 mock 方式。
- 拖动时是实时 emit 还是组件内 draft 抬手 emit、节流频率；键盘平移步长细节。
- 是否保留 `LookPreviewCard.vue` 文件名作为 `OutfitStage` 外壳（对外测试兼容）还是直接替换并更新测试。
- SQLite 迁移函数写法、MySQL 迁移 SQL 文件是否单独落盘、文档更新措辞。
- 具体测试断言与测试文件命名（但覆盖点不得少于第 6 节）。