# 搭配板卡组化改版 — 实现计划

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-16 |
| 设计文档 | 2026-12-16-outfit-board-deck-design.md |
| 原则 | TDD（先写失败测试 → 实现 → 通过 → 重构），不改后端 |

## 阶段划分

### 阶段 1：纯函数层 `utils/outfit-deck.js`
- [x] 先写 `src/__tests__/outfit-deck.spec.js`：层级命名（1 件 / 2 件 / ≥3 件，上装/下装 vs 鞋履/配饰）、`buildDeck` 由内到外、`outermost`、`buildAllCards` 的跨部位与内→外顺序、`clampIndex`、`stepActive` 边界。
- [x] 实现 `outfit-deck.js` 使其通过。

### 阶段 2：`CardDeck.vue`
- [x] 先写 `src/__tests__/card-deck.spec.js`：收态正面为最外层、胶囊“展开 N”、展开后按内搭→中间层→外套渲染全部卡片、往里/往外/移除事件参数、滚轮切换与边界不拦截、空态占位。
- [x] 实现组件：收态 CSS 卡堆（左侧露边）、展开态 `scroll-snap` 轨道、滚轮/触摸/键盘/箭头/圆点、`prefers-reduced-motion`。

### 阶段 3：`LookPreviewCard.vue` 与 `OutfitDeckOverlay.vue`
- [x] 先写 `src/__tests__/look-preview-card.spec.js`：拼贴显示各部位最外层、×N 层角标、空部位、按钮事件与 N=0 隐藏。
- [x] 实现 `LookPreviewCard.vue`（4:3 拼贴卡 + “展开 N 件”）。
- [x] 实现 `OutfitDeckOverlay.vue`（整套全部卡片弹层：滚轮/滑动/箭头/键盘/Esc/焦点与 body 滚动锁）。

### 阶段 4：接入 `OutfitBoard.vue` 与 `OutfitView.vue`
- [x] 重写 `OutfitBoard.vue` 编排 `LookPreviewCard` + 四个 `CardDeck` + `OutfitDeckOverlay`，props/emits 契约不变。
- [x] 更新 `OutfitView.vue` 提示文案与必要样式。

### 阶段 5：回归与验证
- [x] `npx vitest run` 全部通过（含既有 11 条）。
- [x] `npm run build` 通过；检查 eslint/prettier 新文件无明显问题。
- [x] 人工核对验收清单（收态/展开/整套/滚轮/触屏/空态）。

## 风险与缓解

| 风险 | 缓解 |
| --- | --- |
| jsdom 无布局，滚动相关难断言 | 滚轮/切换逻辑走响应式状态，测试断言当前层文本/卡片类名而非像素 |
| 滚轮劫持页面 | 只有能切换时才 `preventDefault`，到边界直接放行；手势节流 |
| 展开态在 2×2 网格里偏窄 | 展开卡片宽约 68% 轨道宽并居中吸附，两侧露邻卡提示可滑 |
| 旧功能回归 | `OutfitBoard` 对外事件契约保持不变，`outfit-board.js` 不动 |