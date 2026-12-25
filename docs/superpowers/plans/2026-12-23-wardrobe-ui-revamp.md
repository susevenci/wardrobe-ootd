# 衣柜搭配系统前端界面视觉与动效改版 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 subagent-driven-development（推荐）或 executing-plans 逐任务实现此计划。步骤使用复选框（`- [x]`）语法来跟踪进度。

**目标：** 按「法式复古衣橱 / 时装手账」方向重做全站视觉与动效，落地 IconScout/Phosphor 本地图标、2 个 Lottie 与 2 张插画，同时保持现有业务闭环与测试全部通过。

**架构：** 新增全局 `styles/`（tokens/base/motion/components）与 `BaseIcon`、`LottiePlayer`、`SiteHeader`、`SiteFooter`、`PageHeader`、`EmptyState`、`ToastHost`、`AuthShell` 等公共组件；`App.vue` 改为壳层 + 路由转场；各页面与现有业务组件只改模板/样式/展示层，不改 store、api、outfit 工具和后端。

**技术栈：** Vue 3 `<script setup>`、Vite 8、Vue Router、Pinia、Vitest + @vue/test-utils + jsdom、`lottie-web`（唯一新增运行时依赖）。

**规格：** `docs/superpowers/specs/2026-12-23-wardrobe-ui-revamp-design.md`

## 全局约束

- 只改 `frontend/` 与 `README.md`；`backend/`、数据库、`src/api/*`、`src/stores/*` 不改。
- 仅新增一个运行时依赖 `lottie-web`；不引入 UI 框架、GSAP、Lenis 或中文字体包。
- 保留现有测试依赖的 class / testid / 文案：`.deck-pill` 文本必须仍为 `展开 N` / `收起`，`.deck-remove`、`.slide-btn`、`.stage-download`、`.act-flip`、`.act-zoom-in`、`.ov-close`、`[data-testid="ai-status"]`、设置页 `input[type=url]` / `input[type=password]` / `select` 不变。
- 所有图标本地化、继承 `currentColor`；运行时不请求 IconScout / Google Fonts。
- 所有动效尊重 `prefers-reduced-motion`；jsdom 下 IntersectionObserver / matchMedia 缺失时安全兜底。
- 文字对比度 ≥ 4.5:1；图标按钮必须带 `aria-label`；点击热区 ≥ 44×44px。
- 每个任务结束运行相关测试并 commit；提交信息用中文 Conventional Commits。

## 审查重点（Review Focus）

1. **图标颜色规范化**：`stroke="#000"`、`fill="#111"` 必须转 `currentColor`，但 `fill="none"` 与多色插画不能被误改；`BaseIcon` 测试断言 `currentColor` 出现且 `fill="none"` 保留。
2. **Lottie 降级与清理**：`prefers-reduced-motion`、无 IntersectionObserver、组件卸载时必须不报错且不残留动画；`LottiePlayer` 测试断言 reduced 时渲染静态图标、卸载时调用 destroy。
3. **全局壳与路由转场**：`App.vue` 改为 `router-view` 插槽 + Transition 后，原 App 测试仍能渲染品牌与登录入口；新增 App 测试断言导航图标/品牌文案存在。
4. **搭配板交互回归**：画布拖动/缩放、卡组展开、整套弹层的行为与 class 不变；`.stage-item` 不加 `left/top` 过渡；现有 `outfit-stage` / `outfit-board-ui` / `card-deck` / `outfit-deck-overlay` 测试全部保持通过。
5. **移动端导航与焦点**：`SiteHeader` 抽屉可开合、Esc 关闭、路由变化关闭；新增 `site-header.spec.js` 断言菜单按钮切换 `aria-expanded` 与 Esc 关闭。

---

### 任务 1：设计 token、公共样式与 BaseIcon

**文件：**
- 创建：`frontend/src/styles/tokens.css`、`base.css`、`motion.css`、`components.css`
- 创建：`frontend/src/utils/icons.js`、`frontend/src/components/BaseIcon.vue`
- 修改：`frontend/src/main.js`
- 测试：`frontend/src/__tests__/base-icon.spec.js`

- [x] **步骤 1：编写失败的测试** `base-icon.spec.js`

```js
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import BaseIcon from '@/components/BaseIcon.vue'
import { getIcon } from '@/utils/icons'

describe('BaseIcon', () => {
  it('渲染指定图标并把黑色描边/填充规范为 currentColor', () => {
    const markup = getIcon('home')
    expect(markup).toContain('currentColor')
    expect(markup).not.toMatch(/stroke="#000"/)
    expect(markup).not.toMatch(/fill="#111"/)
  })
  it('保留 fill="none" 且渲染为 aria-hidden 的 span', () => {
    expect(getIcon('home')).toContain('fill="none"')
    const w = mount(BaseIcon, { props: { name: 'home', size: '20px' } })
    expect(w.attributes('aria-hidden')).toBe('true')
    expect(w.attributes('style')).toContain('20px')
    expect(w.html()).toContain('<svg')
  })
  it('未知图标返回空字符串且不抛错', () => {
    expect(getIcon('not-exist')).toBe('')
    expect(() => mount(BaseIcon, { props: { name: 'not-exist' } })).not.toThrow()
  })
})
```

- [x] **步骤 2：运行测试验证失败**：`cd frontend && npm run test:unit -- --run src/__tests__/base-icon.spec.js`，预期因模块不存在失败。
- [x] **步骤 3：实现**
  - `tokens.css`：照规格 5.1 定义全部变量（保留 `--bg/--surface/--ink/--muted/--line/--brand/--brand-soft` 旧名）。
  - `base.css`：`*{box-sizing:border-box}`、`html{scroll-behavior:smooth}`、body 背景 `--bg` + 淡纸纹（`repeating-linear-gradient` 或内联 SVG，opacity ≤0.35）、`a`、`button`、`img`、`:focus-visible`、`::selection`、细滚动条、`.sr-only`、`.skip-link`、`.container`、`@media (prefers-reduced-motion: reduce)` 关闭平滑滚动。
  - `motion.css`：定义 `page-enter/leave`、`fade-up`、`float`、`card-in`、`modal-in`、`toast-in`、`spin`、`skeleton` 等 keyframes 与 reduced-motion 兜底。
  - `components.css`：`.btn`（primary/ghost/danger/sm/icon）、`.chip`、`.tag`、`.field`、`.card-surface`、`.skeleton`、`.page-head`、`.app-icon` 等公共类。
  - `utils/icons.js`：`import.meta.glob('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true })`；把 `stroke="#000"`/`fill="#111"`/`fill="#000"` 替换为 `currentColor`，保留 `fill="none"`；去掉根 `id="..."`；给根 `<svg>` 补 `width="1em" height="1em" aria-hidden="true" focusable="false"`；导出 `getIcon(name)`、`ICON_NAMES`。
  - `BaseIcon.vue`：`props: { name, size: { default: '1em' } }`，`<span class="app-icon" :style="{ width: size, height: size }" aria-hidden="true" v-html="markup" />`；`.app-icon :deep(svg){width:100%;height:100%;display:block}`。
  - `main.js` 在 `App.vue` 前按序 `import './styles/tokens.css'` 等四个文件。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/base-icon.spec.js`，预期 3 PASS。
- [x] **步骤 5：Commit**：`git add frontend/src/styles frontend/src/utils/icons.js frontend/src/components/BaseIcon.vue frontend/src/main.js frontend/src/__tests__/base-icon.spec.js && git commit -m "feat(frontend): 新增设计 token、公共样式与本地图标组件"`

---

### 任务 2：Lottie 工具与 LottiePlayer

**文件：**
- 创建：`frontend/src/utils/lottie.js`、`frontend/src/components/LottiePlayer.vue`
- 修改：`frontend/package.json`（`npm install lottie-web`）
- 测试：`frontend/src/__tests__/lottie-player.spec.js`

- [x] **步骤 1：编写失败的测试** `lottie-player.spec.js`

```js
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import LottiePlayer from '@/components/LottiePlayer.vue'
import { recolorLottie } from '@/utils/lottie'

afterEach(() => vi.restoreAllMocks())

describe('recolorLottie', () => {
  it('把 hanger 的黑/白/橙替换为品牌色且不修改原对象', () => {
    const src = { layers: [{ c: { k: [0, 0, 0, 1] } }] }
    const out = recolorLottie(src, 'hanger')
    expect(out.layers[0].c.k).not.toEqual([0, 0, 0, 1])
    expect(src.layers[0].c.k).toEqual([0, 0, 0, 1])
  })
})

describe('LottiePlayer', () => {
  it('reduced-motion 下不加载 lottie，渲染静态图标', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const w = mount(LottiePlayer, { props: { name: 'hanger' } })
    await w.vm.$nextTick()
    expect(w.find('.app-icon').exists()).toBe(true)
    expect(w.find('.lottie-box').exists()).toBe(true)
  })
  it('普通环境挂载后卸载不抛错', async () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const w = mount(LottiePlayer, { props: { name: 'success' } })
    await w.vm.$nextTick()
    expect(() => w.unmount()).not.toThrow()
  })
})
```

- [x] **步骤 2：运行测试验证失败**：`npm run test:unit -- --run src/__tests__/lottie-player.spec.js`，预期失败。
- [x] **步骤 3：实现**
  - `npm install lottie-web`（写入 dependencies）。
  - `utils/lottie.js`：导入 `hanger.json` / `success.json`；`recolorLottie(data, name)` 深拷贝并递归遍历对象/数组，把颜色数组 `[r,g,b,a]` 按映射替换（hanger：黑→`#2b211b`、白→`#fff8ee`、橙→`#9a5238`；success：绿→`#5f6648`、白→`#fff8ee`）；`loadLottieData(name)` 返回重映射后的对象。
  - `LottiePlayer.vue`：props `name`（`hanger|success`）、`size`（默认 `160px`）、`loop`（默认 true）、`label`（默认空）；`ref` 容器 `.lottie-box`；`const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches`；reduced 或无 `IntersectionObserver` 且无 `window.requestAnimationFrame` 时渲染 `BaseIcon` 静态兜底（hanger→hanger，success→check）；普通环境 `onMounted` 动态 `import('lottie-web/build/player/lottie_light')`，失败则 `import('lottie-web')`；`loadAnimation({ container, renderer:'svg', loop, autoplay:true, animationData })`；IntersectionObserver 离屏 `pause()`/回屏 `play()`；`onBeforeUnmount` 断开 observer 并 `anim.destroy()`；组件根 `.lottie-box` 设置宽高，`aria-hidden="true"`。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/lottie-player.spec.js`，预期 PASS；再跑 `npm run build` 验证 lottie 动态导入可打包。
- [x] **步骤 5：Commit**：`git add frontend/package.json frontend/package-lock.json frontend/src/utils/lottie.js frontend/src/components/LottiePlayer.vue frontend/src/__tests__/lottie-player.spec.js && git commit -m "feat(frontend): 接入 lottie-web 与可降级的 Lottie 播放器"`

---

### 任务 3：全局壳、导航、页脚、Toast 与 App 改造

**文件：**
- 创建：`frontend/src/composables/useToast.js`、`useReveal.js`
- 创建：`frontend/src/components/ToastHost.vue`、`SiteHeader.vue`、`SiteFooter.vue`、`PageHeader.vue`、`EmptyState.vue`
- 修改：`frontend/src/App.vue`、`frontend/index.html`、创建 `frontend/public/favicon.svg`
- 测试：`frontend/src/__tests__/site-header.spec.js`、`frontend/src/__tests__/toast.spec.js`，更新 `frontend/src/__tests__/App.spec.js`（保留原有断言并补充）

- [x] **步骤 1：编写失败的测试**
  - `site-header.spec.js`：mock `useRoute`（`{ name: 'home', fullPath: '/' }`）、`useRouter`（`{ push: vi.fn() }`）、auth store（`isLoggedIn: false, logout: vi.fn()`）；mount `SiteHeader`；断言存在 `.menu-toggle`，点击后 `aria-expanded="true"` 且 `.mobile-nav` 存在；触发 `keydown.esc` 后 `.mobile-nav` 不存在。
  - `toast.spec.js`：mount `ToastHost`，调用 `useToast().success('已保存')`，`await nextTick()`，断言 `.toast` 文本含"已保存"；调用 `error('出错了')` 断言 `.toast.is-error` 存在。
  - `App.spec.js` 保留原断言，增加 `expect(wrapper.find('.app-icon').exists()).toBe(true)`（品牌衣架图标）与 `expect(wrapper.text()).toContain('WARDROBE ATELIER')`；若 `router-view` stub 导致 slot 报错，使用 `RouterView` stub `{ template: '<div class="route-stub" />' }` 或 `shallow: true` 兼容，确保原断言仍通过。
- [x] **步骤 2：运行测试验证失败**：`npm run test:unit -- --run src/__tests__/site-header.spec.js src/__tests__/toast.spec.js src/__tests__/App.spec.js`，预期失败。
- [x] **步骤 3：实现**
  - `useToast.js`：`const items = ref([])`；`push({ type, message, lottie })` 生成 id，最多保留 3 条，`setTimeout` 2400ms 移除；导出 `useToast()` 与 `toastItems`（供 ToastHost 读取）。
  - `ToastHost.vue`：`<TransitionGroup name="toast" tag="div" class="toast-host" aria-live="polite">`，每条 `.toast`（`:class="is-error/is-info"`），可选 `LottiePlayer name="success" size="56px"`（仅 success 且 lottie 为 `'success'`），`check`/`warning` 图标 + 文本。
  - `SiteHeader.vue`：按规格 5.5；用 `useRoute()` 计算当前路由高亮；`navItems` 登录后 6 项 + 退出按钮；`mobileOpen` ref、`.menu-toggle`（三条 CSS 横线，`aria-expanded`、`aria-controls`）、`.mobile-nav`（`v-if="mobileOpen"`，点击链接关闭，`@keydown.esc` 关闭；`watch(() => route.fullPath, close)`）；`scrolled` 由 scroll 监听（`onMounted`/`onBeforeUnmount`，jsdom 安全）；品牌用 `BaseIcon name="hanger"`；退出调用 auth.logout + router.push({name:'login'})。
  - `SiteFooter.vue`：三列 + 版权 + 素材来源（IconScout / Phosphor Icons / Design Circle）。
  - `PageHeader.vue`：props `eyebrow/title/subtitle`，渲染 `.page-head`，右侧 `<slot />`。
  - `EmptyState.vue`：props `icon`、`title`、`description`；可选 `LottiePlayer` 插槽；默认插槽放按钮。
  - `useReveal.js`：`vReveal` 指令（`mounted` 时若无 IntersectionObserver 或 reduced 直接加 `is-visible`；否则 observe 并在 intersect 时加类并 unobserve；`unmounted` disconnect），另导出 `useReveal` 如不需要可仅导出指令。
  - `App.vue`：按规格 5.2 壳层；`skip-link`、`SiteHeader`、`main#main`、`router-view` 插槽 + `<Transition name="page" mode="out-in">`、`SiteFooter`、`ToastHost`；`router.afterEach` 或 `watch(route.fullPath)` 滚到顶部；`App.vue` 不再包含 `:root` 全局样式（已迁移到 tokens.css）。
  - `index.html`：`lang="zh-CN"`、title、description、favicon；`public/favicon.svg`：陶土棕圆角方块 + 米白衣架路径（可手写简单 SVG，48×48）。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/site-header.spec.js src/__tests__/toast.spec.js src/__tests__/App.spec.js`，预期全部 PASS。
- [x] **步骤 5：Commit**：`git add frontend/index.html frontend/public/favicon.svg frontend/src/App.vue frontend/src/components/SiteHeader.vue frontend/src/components/SiteFooter.vue frontend/src/components/ToastHost.vue frontend/src/components/PageHeader.vue frontend/src/components/EmptyState.vue frontend/src/composables frontend/src/__tests__ && git commit -m "feat(frontend): 搭建复古衣橱全局壳、导航、页脚与 Toast"`

---

### 任务 4：首页、AuthShell、登录与注册

**文件：**
- 创建：`frontend/src/components/AuthShell.vue`
- 修改：`frontend/src/views/HomeView.vue`、`LoginView.vue`、`RegisterView.vue`
- 测试：`frontend/src/__tests__/home-view.spec.js`

- [x] **步骤 1：编写失败的测试** `home-view.spec.js`：mock `useRouter`/`useAuthStore`；mount `HomeView`；断言包含"衣服很多"、"开始整理衣柜"、`#how-it-works` 存在、`.feature-card` 数量 3、`.hero-lottie` 存在、CTA 点击调用 `router.push`（未登录→login）。
- [x] **步骤 2：运行测试验证失败**：`npm run test:unit -- --run src/__tests__/home-view.spec.js`。
- [x] **步骤 3：实现**
  - `HomeView.vue` 按规格 5.6 重写模板与 scoped 样式：Hero 左侧文案/CTA/徽标，右侧 `.hero-stage`（拱形底板 + `.hero-lottie` 内 `LottiePlayer name="hanger"` + 3 张漂浮吊牌用 `BaseIcon` + LOOK 01 小卡 + ATELIER 印章）；数据条 4 项；`#how-it-works` 三张 `.feature-card`；`ATELIER NOTES` 区用 `tailor-sewing.svg`（`<img :src="tailorSewing" alt="裁缝正在使用缝纫机">`，import 自 assets）；底部 CTA 带；`v-reveal` 用于功能卡/手账区；保留 `enter()` 逻辑。
  - `AuthShell.vue`：props `eyebrow`、`title`、`subtitle`、`quote`、`illustration`、`illustrationAlt`；左侧品牌面板（`BaseIcon hanger` + 引语 + 插画 + 标签），右侧 `<slot />`；`AuthShell` 根 `.auth-shell`，≤860px 隐藏 `.auth-brand`。
  - `LoginView.vue`：使用 `AuthShell`，传 `vintage-iron.svg`；表单保持 `account`/`password`/`error`/`loading` 与 `submit` 逻辑；输入框包 `.field-with-icon`（`user` / `lock` 图标）；错误加 `warning` 图标；保留演示账号提示。
  - `RegisterView.vue`：使用 `AuthShell`，传 `tailor-sewing.svg`；4 个输入框图标（user/email/lock/lock），保留校验与逻辑。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/home-view.spec.js src/__tests__/App.spec.js`，预期 PASS；`npm run build` 通过。
- [x] **步骤 5：Commit**：`git add frontend/src/components/AuthShell.vue frontend/src/views/HomeView.vue frontend/src/views/LoginView.vue frontend/src/views/RegisterView.vue frontend/src/__tests__/home-view.spec.js && git commit -m "feat(frontend): 重做首页与登录注册分栏视觉"`

---

### 任务 5：衣柜页、GarmentCard、表单/批量/清理弹窗

**文件：**
- 修改：`frontend/src/views/WardrobeView.vue`、`frontend/src/components/GarmentCard.vue`、`GarmentForm.vue`、`GarmentBatchForm.vue`、`ImageCleanupDialog.vue`
- 测试：沿用现有 `garment-batch-form.spec.js`、`garment-form-cleanup.spec.js`、`image-cleanup-dialog.spec.js`、`garment-estimate.spec.js`；新增 `frontend/src/__tests__/garment-card.spec.js`

- [x] **步骤 1：编写失败的测试** `garment-card.spec.js`：mount `GarmentCard`（garment 对象）；断言 `.card` 存在、`.slot` 文本为"上装"、存在 `button[aria-label^="编辑"]` 与 `button[aria-label^="删除"]` 且内部含 `.app-icon`；selectable 时点击 `.card` 触发 `toggle`，选中态 `.check.on` 存在。
- [x] **步骤 2：运行测试验证失败**：`npm run test:unit -- --run src/__tests__/garment-card.spec.js`。
- [x] **步骤 3：实现**
  - `GarmentCard.vue` 按规格 5.8：保留 `.card/.thumb/.thumb-img/.slot/.check/.card-actions/.info/.tags/.tag/.dot`；把 `✎`/`×` 换成 `BaseIcon edit/trash`，按钮加 `aria-label`；slot 徽标加部位图标（`slotIcon` map：top→t-shirt、bottom→trousers、shoes→shoes、accessory→handbag）；selectable 时加 `tabindex="0"`、`role="button"`、Enter/Space 触发 toggle；`check` 用 `BaseIcon check`；样式按规格（木杆伪元素、hover/focus-within/触摸常显、选中 spring）。
  - `WardrobeView.vue` 按规格 5.8：`PageHeader` + 概览条（`total`、页码、`paletteColors` 去重、`slotSummary` 去重）；筛选卡（搜索框 + clear 按钮、季节/场合带图标 select、部位 chip 组、重置按钮）；保留 `filters` 字段与 `watch` 逻辑；加载骨架（`.skeleton-card` × 6）；空状态 `EmptyState` + `LottiePlayer hanger`；错误条 + 重试；分页按钮加 arrow 图标；弹窗头部加 eyebrow/关闭按钮（`close` 图标）并支持 Esc 关闭；保留 `.modal/.modal-card`。
  - `GarmentForm.vue`：上传框虚线缝线 + upload 图标占位；按钮加 magic-wand/save/close 图标；输入框 focus 用全局样式；不改 `touched`/估算/AI/清理逻辑与按钮文案。
  - `GarmentBatchForm.vue`：dropzone 加 upload 图标；工具栏/行卡片/状态徽标/清理按钮/底部按钮按规格换新；保留所有 class、`data-bulk`、`data-field`、状态文案与逻辑。
  - `ImageCleanupDialog.vue`：保留所有 `cleanup-*` class 与 Teleport 结构；按规格替换背景、弹窗、工具栏、画布区、footer 按钮的样式与图标（撤销/重做可用 arrow-left/right 旋转或 refresh，确认用 check，取消用 close；若加图标不改变按钮文本断言）。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/garment-card.spec.js src/__tests__/garment-batch-form.spec.js src/__tests__/garment-form-cleanup.spec.js src/__tests__/image-cleanup-dialog.spec.js src/__tests__/garment-estimate.spec.js`，预期全部 PASS。
- [x] **步骤 5：Commit**：`git add frontend/src/views/WardrobeView.vue frontend/src/components/GarmentCard.vue frontend/src/components/GarmentForm.vue frontend/src/components/GarmentBatchForm.vue frontend/src/components/ImageCleanupDialog.vue frontend/src/__tests__/garment-card.spec.js && git commit -m "feat(frontend): 升级衣柜页、衣物卡片与上传清理弹窗视觉"`

---

### 任务 6：搭配板、画布、卡组与整套弹层

**文件：**
- 修改：`frontend/src/views/OutfitView.vue`、`frontend/src/components/OutfitBoard.vue`、`OutfitStage.vue`、`CardDeck.vue`、`OutfitDeckOverlay.vue`
- 测试：沿用 `outfit-board-ui.spec.js`、`outfit-board.spec.js`、`outfit-stage.spec.js`、`card-deck.spec.js`、`outfit-deck-overlay.spec.js`、`outfit-deck.spec.js`

- [x] **步骤 1：先跑基线测试**：`npm run test:unit -- --run src/__tests__/outfit-board-ui.spec.js src/__tests__/outfit-board.spec.js src/__tests__/outfit-stage.spec.js src/__tests__/card-deck.spec.js src/__tests__/outfit-deck-overlay.spec.js src/__tests__/outfit-deck.spec.js`，预期全 PASS，记录基线。
- [x] **步骤 2：实现 OutfitView + OutfitBoard**
  - `OutfitView.vue`：`PageHeader`（eyebrow `STYLE LAB`、标题、副标题、右侧"我的搭配"链接带 bookmark 图标）；两列布局 + 左侧 sticky；`pickerKeyword` + `pickerSlot` + `filteredWardrobe` 本地筛选（保留 `wardrobe` 原数组与 `isSelected/toggleGarment`）；picker 头部搜索框 + 部位 chip；`GarmentCard selectable` 列表；元信息区衬线名称输入 + 带图标季节/场合；底部计数 + 清空（trash）+ 保存（save，loading）；保存成功调用 `useToast().success('搭配已保存', { lottie: 'success' })` 后 `router.push`；错误 warning 图标；不改 `save/applyOutfit/clearBoard` 业务逻辑。
  - `OutfitBoard.vue`：仅样式/间距调整，保留结构。
- [x] **步骤 3：实现 OutfitStage / CardDeck / OutfitDeckOverlay**
  - `OutfitStage.vue`：保留全部 `.stage-*` / `.act-*` class、按钮文案与事件；顶部按钮加 refresh/download/expand 图标；工具条按钮加 repeat/zoom-in/zoom-out/layers/refresh/trash 图标；画布背景加裁缝台网格/虚线内框（不改变 `.stage` 的 aspect-ratio 与定位）；`.stage-item` 挂载动画 `item-in`，不给 left/top 加 transition；空画布加静态衣架图标 + 保留"还没有衣物"文案；缩放 handle 保留。
  - `CardDeck.vue`：保留 `.deck-*`、`.slide-*`、`.deck-pill` 精确文本；头部/空态加部位图标；箭头换 arrow-left/right 图标（aria-label 保留）；`.deck-remove` 内换 close 图标（aria-label 保留）；展开按钮加图标但保留文字。
  - `OutfitDeckOverlay.vue`：保留 `.ov-*` 与 aria-label；close 换 close 图标；箭头换 arrow 图标；背景/圆角/阴影/入场动画更新。
- [x] **步骤 4：运行测试验证通过**：重跑步骤 1 的 6 个测试文件，预期全部 PASS；再跑 `npm run test:unit -- --run` 全量，预期无回归。
- [x] **步骤 5：Commit**：`git add frontend/src/views/OutfitView.vue frontend/src/components/OutfitBoard.vue frontend/src/components/OutfitStage.vue frontend/src/components/CardDeck.vue frontend/src/components/OutfitDeckOverlay.vue && git commit -m "feat(frontend): 升级搭配板裁缝台画布与卡组交互视觉"`

---

### 任务 7：我的搭配、今日推荐与设置

**文件：**
- 修改：`frontend/src/views/OutfitListView.vue`、`RecommendView.vue`、`SettingsView.vue`
- 测试：沿用 `settings-view.spec.js`；新增 `frontend/src/__tests__/recommend-view.spec.js`（mock `recommendApi.generate` 返回 2 套，断言 `LOOK 01`、`.look-card` 数量、点击"载入搭配板微调"写入 sessionStorage 并 push）。

- [x] **步骤 1：编写失败的测试** `recommend-view.spec.js`：mock `useRouter`、`recommendApi.generate` 返回 `{ data: [outfit1, outfit2] }`；mount `RecommendView`；`await flushPromises()`；断言 `.look-card` 长度 2、文本含 `LOOK 01`、点击 `.load-board-btn` 后 `router.push` 被调用且 sessionStorage 有 `wardrobe_pending_outfit`。
- [x] **步骤 2：运行测试验证失败**：`npm run test:unit -- --run src/__tests__/recommend-view.spec.js`。
- [x] **步骤 3：实现**
  - `OutfitListView.vue` 按规格 5.10：`PageHeader`（LOOKBOOK + 新建搭配 plus 图标）；卡片封面编号 `LOOK 0N`、件数胶囊（layers 图标）、`OutfitLookCanvas` 外框、信息区元信息图标（date/star/layers）、编辑/删除按钮（edit/trash）；骨架、空状态（`LottiePlayer hanger` 或插画）、错误态；保留 `load/edit/remove` 逻辑与文案。
  - `RecommendView.vue` 按规格 5.11：`PageHeader`（DAILY EDIT）；控制卡（date/star 图标 + refresh 按钮）；加载骨架；结果卡 `.look-card` + `LOOK 0N` + `OutfitLookCanvas :board="boardFromItems(o.items)"`（import `boardFromItems`）+ 色板条 + 标签 + `.load-board-btn` 按钮（arrow-right 图标）保留 `loadToBoard`；空状态/错误；`is-shuffling` 短暂过渡（reduced-motion 关闭）。
  - `SettingsView.vue` 按规格 5.12：`PageHeader`（PREFERENCES）；两列 `.settings-grid`；左说明卡（magic-wand、`data-testid="ai-status"` 状态、说明、`vintage-iron.svg`）；右表单卡（link/lock/refresh/check/save 图标前缀或按钮图标，保留所有输入类型、文案、`load/test/save/reset` 逻辑）；≤900px 单列。
- [x] **步骤 4：运行测试验证通过**：`npm run test:unit -- --run src/__tests__/recommend-view.spec.js src/__tests__/settings-view.spec.js`，预期 PASS；再跑全量 `npm run test:unit -- --run`。
- [x] **步骤 5：Commit**：`git add frontend/src/views/OutfitListView.vue frontend/src/views/RecommendView.vue frontend/src/views/SettingsView.vue frontend/src/__tests__/recommend-view.spec.js && git commit -m "feat(frontend): 升级搭配列表、今日推荐与设置页视觉"`

---

### 任务 8：响应式、无障碍、文档与最终回归

**文件：**
- 修改：`README.md`（补充"界面视觉"与素材来源/许可说明）
- 可能微调：`frontend/src/styles/*.css`、各页面 scoped CSS、`docs/superpowers/specs/2026-12-23-wardrobe-ui-revamp-design.md`（状态改为已批准/已实现）

- [x] **步骤 1：全量检查**：`cd frontend && npm run test:unit -- --run && npm run build && npm run lint`；`cd ../backend && npm test`。预期全部通过、构建成功、无 lint 错误。
- [x] **步骤 2：启动前后端并用浏览器验证**：`start-dev.bat` 或分别 `npm run dev`；在 1440 / 1024 / 768 / 390 宽度检查 8 个页面：
  - 无横向滚动；导航抽屉可开合、Esc 关闭；卡片操作在触摸宽度可见。
  - 首页 Lottie 播放且离屏暂停；开启 reduced-motion 后 Lottie 不加载、显示静态图标；弹窗/Toast/页面转场正常。
  - 登录 → 衣柜（搜索/筛选/添加/批量/清理）→ 搭配板（点选、拖动、缩放、翻转、层序、保存、展开）→ 我的搭配 → 今日推荐载入 → 设置，无控制台错误。
- [x] **步骤 3：修复回归并重跑步骤 1**，直到全部通过。
- [x] **步骤 4：更新 README 与设计文档状态**：README 增加界面改造说明、素材来源（IconScout / Phosphor Icons / Design Circle，均为免费/无需署名或 MIT）与 `lottie-web` 说明；设计文档状态改为"已批准并已实现"。
- [x] **步骤 5：Commit**：`git add README.md docs/superpowers/specs/2026-12-23-wardrobe-ui-revamp-design.md frontend && git commit -m "docs: 补充界面视觉说明并完成最终回归"`
