# 衣柜搭配系统 — 前端界面视觉与动效改版 — 设计文档

| 项目 | 内容 |
| --- | --- |
| 日期 | 2026-12-23 |
| 状态 | 已批准并已实现 |
| 范围 | `frontend/src`、`frontend/index.html`、`frontend/public`、`frontend/package.json`、`README.md` |
| 关联 | `docs/superpowers/specs/2026-12-16-wardrobe-revamp-design.md`、`docs/superpowers/specs/2026-12-21-wardrobe-cleanup-canvas-design.md`、`docs/specs/SPEC.md` |

## 1. 意图和背后的原因

用户是项目作者、主要使用者和课程答辩演示者。现有功能闭环已经完整（登录、衣柜 CRUD、批量添加、图片清理、叠穿搭配、自由画布、整套图、规则推荐、AI 设置），但界面仍是"基础卡片 + 文字"的骨架状态：

- 全局样式集中在 `App.vue` 的一个 `<style>` 块里，各页面各自写 scoped CSS，按钮、输入框、弹窗、空状态样式不统一。
- 页面几乎没有图标，交互按钮用 `✎`、`×`、`+`、`→` 等字符；`index.html` 标题仍是 `Vite App`，favicon 是默认图标。
- 页面缺少材质、层次、插画和动效，视觉上"简洁"到像未完成的原型，不能支撑"数字衣帽间"的产品气质，也不足以在答辩时形成记忆点。

用户明确要求：**按「法式复古衣橱 / 时装手账」方向（方向 A）做全站美化，不要那么简洁，要有动画、流畅，图标库用 IconScout 连接器，动画可用 Lottie**。本设计只改前端视觉与交互表现，不改后端接口、数据库结构、认证、AI 配置和推荐规则。

## 2. 目标 / 非目标 / 反目标

### 目标

- **G1 统一设计系统**：建立全局颜色、字体、间距、圆角、阴影、层级与动效 token，所有页面和现有组件共用一套变量，消除"每页一套样式"。
- **G2 法式复古衣橱视觉**：燕麦奶白 + 浓缩咖啡 + 陶土棕 + 橄榄绿，搭配衬线标题、亚麻纸纹、裁缝虚线、吊牌、衣架与复古插画，丰富但不杂乱。
- **G3 图标系统落地**：用本地化的 SVG 图标组件替换字符图标；22 个 IconScout 图标 + 16 个 Phosphor 图标（MIT，因 IconScout 每日下载额度限制补齐），全部跟随 `currentColor`，运行时不依赖外网。
- **G4 动效与流畅感**：路由转场、首页入场与漂浮、滚动显现、卡片错落入场、悬停抬升、筛选切换、弹窗弹性进入、保存成功 Toast 与 2 个 Lottie 动画；全部尊重 `prefers-reduced-motion`。
- **G5 全站页面升级**：全局壳（导航/页脚/Toast）、首页、登录、注册、衣柜、搭配板、我的搭配、今日推荐、设置全部按同一视觉语言改造，并保持移动端可用。
- **G6 不破坏现有闭环**：现有前端 99 个测试、后端 56 个测试、`npm run build` 全部保持通过；不修改 API 契约与数据库字段。

### 非目标

- 不做暗色模式、不做多语言、不做主题切换器。
- 不引入 Element Plus / Naive UI 等 UI 框架；不引入 GSAP / Lenis 等动画或滚动劫持库；仅新增 `lottie-web` 一个运行时依赖。
- 不重写业务逻辑：`outfit-board.js`、`outfit-layout.js`、`outfit-compose.js`、`garment-estimate.js`、`image-cleanup.js`、store、api 模块保持行为不变。
- 不新增后端接口、不改数据库、不改推荐规则、不改 AI 配置读写逻辑。
- 不做 AI 真人试穿、3D、复杂物理动效。

### 反目标

- 不把装饰堆到影响可读性：每个页面只保留一个主要视觉焦点，主流程按钮始终一眼可见。
- 不为了动画牺牲操作：拖动衣物时不给 `left/top` 加过渡；不劫持页面滚动；不在一个页面放多个循环 Lottie。
- 不用 hover 作为唯一操作入口：触摸端和键盘焦点下，卡片操作按钮同样可见。
- 不把字体或图标做成运行时外网请求：演示环境断网也能正常显示。
- 不删除或弱化现有测试断言来"通过"；需要改 DOM 时保留原有 class、`aria-label` 与文案。

## 3. 约束

- 前端栈：Vue 3 `<script setup>` + 纯 JS、Vite、Vue Router、Pinia、Vitest + @vue/test-utils + jsdom。jsdom 无真实 Canvas 2D，也没有 IntersectionObserver / matchMedia（需要兜底）。
- 现有测试依赖的选择器必须保留：`.deck-pill` 文本必须仍为 `展开 N` / `收起`；`.deck-remove`、`.slide-btn`、`.stage-download`、`.act-flip`、`.act-zoom-in`、`.ov-close`、`[data-testid="ai-status"]` 等 class / testid 不变；设置页仍保留 `input[type=url]`、`input[type=password]`、`select`。
- 现有全局 CSS 变量名（`--bg`、`--surface`、`--ink`、`--muted`、`--line`、`--brand`、`--brand-soft`）被所有页面 scoped CSS 引用，新 token 必须兼容这些名字，再追加新变量。
- 现有图片与 Canvas 逻辑不变；`OutfitLookCanvas` 的 3:4 比例与透明底展示保持，不因外框圆角/背景改变影响导出。
- IconScout 免费账号每日下载上限约 10 个：目前 22 个 IconScout 图标 + 2 个 Lottie + 2 张插画已下载；剩余 16 个图标已用 Phosphor Icons（MIT）补齐，全部为本地文件。
- 不修改 `backend/` 与数据库；`README.md` 只补充界面与素材来源说明。

## 4. 实现方案（用户已选定）

### 4.1 视觉方向

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 法式复古衣橱 / 时装手账** | 暖燕麦底 + 陶土棕 + 橄榄绿；衬线大标题；亚麻纸纹、吊牌、裁缝虚线、复古插画；优雅编排动效 | 温暖、有质感、贴合"衣柜/裁缝"语义；内容层次丰富但可控；与现有暖色基底衔接自然 | **用户选定** |
| B. 奶油原木日系 | 原木圆角、大留白、手绘小图标、轻微弹跳 | 温柔稳妥，但偏"更精致的简洁"，与用户"不那么简洁"的诉求有差距 | 未采用 |
| C. 暗调秀场轻奢 | 墨黑底、香槟金细线、大图海报、光扫与视差 | 冲击力强，但表单/衣柜/清理台长时间使用偏压抑，改造面更大 | 未采用 |

### 4.2 图标与插画来源

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. IconScout 为主 + Phosphor 补齐** | 用 IconScout MCP 选素材并下载 22 图标、2 Lottie、2 插画；剩余 16 个通用图标用 Phosphor（MIT）本地 SVG 补齐 | 核心视觉资产来自 IconScout；风格统一为圆角线性；不受每日额度阻塞；全部本地化、无需署名 | **已执行** |
| B. 全部 IconScout | 每天 10 个，分 3 天补完 21 个图标 | 来源最统一，但阻塞开发 3 天，且网站端同样受额度限制 | 未采用 |
| C. 全部 Phosphor / Lucide | 放弃 IconScout | 风格统一但没用上用户指定的连接器，也缺少 Lottie/插画 | 未采用 |

### 4.3 动效实现

| 方案 | 做法 | 取舍 | 结论 |
| --- | --- | --- | --- |
| **A. 原生 CSS + Vue Transition + lottie-web** | 页面转场、卡片入场、悬停、弹窗、Toast 用 CSS 关键帧 + `<Transition>` / `<TransitionGroup>`；滚动显现用 IntersectionObserver；仅 2 个 Lottie 用 `lottie-web` 本地播放 | 依赖少（只加 `lottie-web`）、性能可控、测试友好；复杂时间线用 CSS delay 编排即可 | **本设计选定** |
| B. 引入 GSAP + ScrollTrigger | 用 GSAP 做首页时间线与滚动编排 | 编排更强，但多一个依赖，jsdom 测试需要更多 mock；本项目动效规模用 CSS 足够 | 未采用 |
| C. 引入 Lenis 平滑滚动 | 全局平滑滚动 | 手感"顺滑"，但会劫持滚动、影响可访问性，移动端易出问题 | 未采用 |

## 5. 详细规格

### 5.1 设计 token（`src/styles/tokens.css`）

```css
:root {
  /* 背景与表面 */
  --bg: #f7f0e5;
  --bg-deep: #efe4d4;
  --surface: #fffbf4;
  --surface-2: #fbf5ea;
  --ink: #2b211b;
  --ink-soft: #4a3b32;
  --muted: #6f6258;
  --line: #e3d5c4;
  --line-strong: #cdb8a2;

  /* 品牌与语义色 */
  --brand: #9a5238;
  --brand-strong: #84432d;
  --brand-soft: #f1e1d6;
  --olive: #5f6648;
  --olive-soft: #e8ebdd;
  --gold: #c8963e;
  --rose: #c68e86;
  --danger: #b5453b;
  --danger-soft: #fbe9e6;
  --success: #4f6b45;
  --success-soft: #eaf1e4;

  /* 圆角与阴影 */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 20px;
  --radius-xl: 28px;
  --radius-pill: 999px;
  --shadow-sm: 0 2px 8px rgba(60, 40, 25, 0.06);
  --shadow-md: 0 12px 28px rgba(60, 40, 25, 0.1);
  --shadow-lg: 0 24px 60px rgba(60, 40, 25, 0.16);

  /* 字体 */
  --font-serif: "Noto Serif SC", "Songti SC", "STSong", "SimSun", Georgia, serif;
  --font-sans: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-latin: Georgia, "Times New Roman", "Cormorant Garamond", serif;

  /* 间距与布局 */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 48px;
  --space-8: 64px;
  --container: 1240px;
  --header-h: 72px;

  /* 动效 */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --dur-fast: 150ms;
  --dur-base: 220ms;
  --dur-enter: 320ms;
  --dur-hero: 520ms;
  --focus-ring: 0 0 0 3px rgba(154, 82, 56, 0.28);
}
```

- 对比度已核算：`#2b211b` on `#f7f0e5` 13.88:1；`#6f6258` on `#fffbf4` 5.71:1；`#fff8ee` on `#9a5238` 5.47:1；`#fff8ee` on `#5f6648` 5.72:1；`#9a5238` on `#f7f0e5` 5.1:1。
- `--gold`、`--rose` 只用于装饰、色块、插画点缀；不用作浅底上的正文文字色。若金色底上放文字，用 `--ink`。
- 不引入外部字体请求：中文标题用系统宋体栈，正文用系统无衬线栈，英文点缀用 Georgia。`font-variant-numeric: tabular-nums` 用于数字。
- 全局样式拆分：`tokens.css`、`base.css`（reset、body 背景、纸纹、选中态、焦点态、滚动条）、`motion.css`（keyframes 与 reduced-motion 兜底）、`components.css`（`.btn`、`.chip`、`.tag`、`.field`、`.card`、`.skeleton`、`.page-head` 等公共类）。在 `main.js` 中按顺序引入，`App.vue` 只保留壳层 scoped 样式。

### 5.2 公共组件与工具

| 文件 | 职责 |
| --- | --- |
| `src/utils/icons.js` | 用 `import.meta.glob('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true })` 读取全部 SVG；把 `stroke="#000"` / `fill="#111"` / `fill="#000"` 规范为 `currentColor`，保留 `fill="none"`，去掉根节点 `id`，补 `width="1em" height="1em" aria-hidden="true" focusable="false"`；导出 `getIcon(name)` 与 `ICON_NAMES` |
| `src/components/BaseIcon.vue` | props：`name`、`size`（默认 `1em`）；渲染 `<span class="app-icon" :style="{ width: size, height: size }" v-html="markup" aria-hidden="true" />`；仅用于本地可信 SVG；图标按钮由外层按钮提供 `aria-label` |
| `src/utils/lottie.js` | `recolorLottie(data, mapping)`：深拷贝 Lottie JSON，把归一化 RGBA 颜色按映射替换；`hanger`：黑→`#2b211b`、白→`#fff8ee`、橙→`#9a5238`；`success`：绿→`#5f6648`、白→`#fff8ee`；导出 `loadLottieData(name)` |
| `src/components/LottiePlayer.vue` | props：`name`（`hanger` / `success`）、`size`、`loop`、`label`；动态 `import('lottie-web/build/player/lottie_light')`（若 Vite 解析子路径失败则退回 `lottie-web` 默认入口），SVG renderer；`prefers-reduced-motion` 或 jsdom 环境直接渲染静态 `BaseIcon` 替代（`hanger`→衣架图标，`success`→check 图标）；用 IntersectionObserver 在离屏时 pause、回屏 play；卸载时 destroy |
| `src/components/SiteHeader.vue` | 顶部导航：品牌（衣架图标 + "衣柜搭配" + 小字 `WARDROBE ATELIER`）、桌面导航（图标+文字）、滚动收缩、当前项高亮、移动端抽屉（CSS 三横线按钮 + 遮罩 + Esc 关闭） |
| `src/components/SiteFooter.vue` | 品牌语、快捷链接、素材来源说明（IconScout / Phosphor Icons / Design Circle）、版权 |
| `src/components/PageHeader.vue` | props：`eyebrow`、`title`、`subtitle`；默认插槽放右侧操作按钮；统一内页页头排版 |
| `src/components/EmptyState.vue` | props：`icon` / `lottie`、`title`、`description`；默认插槽放操作按钮；统一空状态 |
| `src/components/ToastHost.vue` + `src/composables/useToast.js` | 全局 Toast：`success / error / info`，可带 `lottie: 'success'`；固定在右上（移动端顶部居中），2.4s 自动消失，最多同时 3 条；`role="status"` / `aria-live="polite"` |
| `src/components/AuthShell.vue` | 登录/注册共用左右分栏壳：左侧品牌引语 + 插画 + 细线装饰，右侧表单插槽；移动端隐藏左侧插画或缩为顶部品牌条 |
| `src/composables/useReveal.js` | 封装 IntersectionObserver：`v-reveal` 指令或 `useReveal`；元素进入视口加 `.is-visible`；无 IO 或 reduced-motion 时立即显现 |
| `src/components/AppModal.vue`（可选） | 仅在需要新弹窗时使用；已有复杂弹窗（图片清理、整套展开）不强制迁移，保留 Teleport 结构并更新样式与动画 |

**`App.vue` 新结构**：

```vue
<div class="app-shell">
  <a class="skip-link" href="#main">跳到主要内容</a>
  <SiteHeader />
  <main id="main" class="main" tabindex="-1">
    <router-view v-slot="{ Component, route }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="route.fullPath" />
      </Transition>
    </router-view>
  </main>
  <SiteFooter />
  <ToastHost />
</div>
```

- 路由切换后 `window.scrollTo({ top: 0, behavior: 'auto' })`；锚点滚动用 CSS `scroll-behavior: smooth`，`prefers-reduced-motion` 下改为 `auto`。
- 首页/登录页隐藏页脚？不隐藏，页脚统一保留；登录/注册页因 `AuthShell` 高度较高，页脚自然落在下方。
- `index.html`：`lang="zh-CN"`、`<title>衣柜搭配 · Wardrobe Atelier</title>`、`meta name="description"`、`<link rel="icon" type="image/svg+xml" href="/favicon.svg">`；新增 `public/favicon.svg`（陶土棕圆角方块 + 米白衣架线稿）。

### 5.3 图标清单（38 个，全部本地化）

| 来源 | 图标名 | 主要用途 |
| --- | --- | --- |
| IconScout（22） | `home`、`search`、`filter`、`settings`、`plus`、`upload`、`download`、`save`、`trash`、`check`、`close`、`arrow-left`、`arrow-right`、`user`、`email`、`lock`、`image`、`edit`、`layers`、`magic-wand`、`hanger`、`t-shirt` | 导航、搜索/筛选、添加/批量、下载整套图、保存、删除、确认/关闭、翻页、表单、编辑、叠穿/层级、AI 推荐、品牌/衣架、上装 |
| Phosphor（16） | `bookmark`、`star`、`sort`、`date`、`link`、`warning`、`help`、`expand`、`move`、`zoom-in`、`zoom-out`、`refresh`、`repeat`、`trousers`、`shoes`、`handbag` | 我的搭配、推荐/收藏、排序、季节/日历、AI 连接、警告、帮助、展开、拖拽、缩放、刷新/换一批、翻转/循环、下装、鞋履、配饰 |

- 图标尺寸：内联 16–18px；导航与主按钮 18–20px；空状态/装饰 28–48px。全部继承 `currentColor`。
- 不再用 `✎`、`×`、`+`、`→` 作为交互按钮图标；正文中的箭头文案可保留。图标按钮必须带 `aria-label` 或可见文字，点击热区 ≥44×44px（视觉尺寸可小于热区）。
- 图标源文件保留在 `frontend/src/assets/icons/`；不重命名、不删除，后续若替换 IconScout 原版只需覆盖同名文件。

### 5.4 素材清单（42 个，已全部下载）

- 图标 38 个：`frontend/src/assets/icons/*.svg`（22 IconScout + 16 Phosphor，均为 MIT / 免费商用、无需署名）。
- Lottie 2 个：`frontend/src/assets/lottie/hanger.json`（300×300，2 层，衣架）、`success.json`（1000×1000，4 层，成功勾）。
- 插画 2 张：`frontend/src/assets/illustrations/tailor-sewing.svg`（裁缝与缝纫机）、`vintage-iron.svg`（复古熨斗熨烫），均为 Design Circle 同系列，免费、无需署名。
- 使用位置：`hanger.json` 只用于首页 Hero 衣架牌 + 衣柜空状态；`success.json` 只用于保存搭配成功的 Toast；`tailor-sewing.svg` 用于首页"衣橱手账"区 + 注册页；`vintage-iron.svg` 用于登录页 + 设置页。
- `LottiePlayer` 在 `prefers-reduced-motion` 下不加载 Lottie，直接显示对应静态图标；在 jsdom 测试环境同样走静态分支，避免测试环境报错。
- 素材预览总图保留在 `_tmp_skill_export/preview_sheet/素材清单预览.png`（临时目录，不入库）；README 记录来源与许可。

### 5.5 全局壳与导航

- **SiteHeader**：高度 72px；sticky top 0；背景 `rgba(255, 251, 244, 0.86)` + `backdrop-filter: blur(14px)`；底部 1px `--line`；滚动超过 16px 加 `--shadow-sm` 并收缩到 60px（220ms）。
- **品牌**：左侧 38px 陶土棕圆角方块内放米白 `hanger` 图标；右侧两行：`衣柜搭配`（衬线 20px）+ `WARDROBE ATELIER`（10px、字距 0.18em、`--muted`）。品牌区可点击回首页。
- **导航项**：登录后：首页（home）、我的衣柜（t-shirt）、搭配板（layers）、今日推荐（magic-wand）、我的搭配（bookmark）、设置（settings）、退出（arrow-right）。未登录：首页、登录、注册。当前项使用 `--brand-soft` 胶囊背景 + `--brand` 文字/图标，带 200ms 过渡；首页用精确匹配。
- **移动端**：≤860px 隐藏桌面导航，显示 44px 菜单按钮（三条 CSS 横线，不使用图标）；抽屉从顶部下滑，遮罩 `rgba(43,33,27,.4)` + blur；每项 48px 高、图标+文字；路由变化或 Esc 关闭；抽屉展开时锁定 body 滚动。
- **SiteFooter**：背景 `--bg-deep`，上边 1px `--line`；三列：品牌/一句产品语、快捷导航、素材来源与许可；底部细线 + 版权。移动端单列。

### 5.6 首页（HomeView）

- **Hero**：两列 `1.05fr / 0.95fr`，最小高度约 560px，`padding: 48px 0 56px`。
  - 左侧：eyebrow 胶囊（`hanger` 图标 + `YOUR DIGITAL WARDROBE · EST. 2026`）；H1 衬线 `clamp(36px, 5.2vw, 64px)`，保留"衣服很多，却总觉得没衣服穿？"，"没衣服穿"加陶土棕斜体/手绘下划线；lead 文案；主按钮"开始整理衣柜"（arrow-right 图标）+ 次按钮"看看怎么用"（锚点到 `#how-it-works`）；底部一行小徽标：`本地估算`、`AI 可选`、`自由叠穿`。
  - 右侧：Hero 场景（`aria-hidden="true"` 为主）：一块拱形/圆角"衣橱镜"底板（`--surface` + 细线 + 内层虚线）；中央深色吊牌卡放 `LottiePlayer name="hanger"`（约 190–220px，循环）；周围漂浮 3 张布样/吊牌：上装（t-shirt 图标 + `TOP`）、下装（trousers + `BOTTOM`）、鞋履（shoes + `SHOES`）；一张"LOOK 01 / 今日搭配"小卡（4 个色点 + 手写感英文）；角落一枚圆形"ATELIER"印章（CSS 边框 + 小字）。漂浮用 6–8s 交替缓动，幅度 ≤8px，错开 delay。
  - 入场：eyebrow → H1 两行 → lead → 按钮 → 右侧场景依次淡入上浮（CSS animation + delay），总时长 ≤900ms；reduced-motion 直接显示终态。
- **数据条**：Hero 下方细线上下分隔，4 列：`4` 大部位分类、`3` 套推荐方案、`1` 键合成整套图、`0` 门槛（不配 AI 也能用）；数字用衬线 32px，说明用 13px muted；≤700px 变 2×2。
- **功能三步（`#how-it-works`）**：眉题 `HOW IT WORKS` + 标题"从衣柜到整套 look，只要三步"；3 张卡片：01 拍照入库（upload 图标；底部 mini 视觉：3 个部位小图标）、02 自由叠穿（layers 图标；底部 3 层错位卡片）、03 智能推荐（magic-wand 图标；底部 3 个色点 + 星标）；卡片 hover 抬升 4px，图标容器轻微旋转，滚动显现 stagger。
- **衣橱手账区**：左右分栏：左侧 `tailor-sewing.svg` 插画放在纸质相框/吊牌内（略微倾斜 -1.5deg），右侧眉题 `ATELIER NOTES` + 衬线标题"像裁缝一样，整理你的衣橱" + 3 条带图标的清单（image 清理图片、layers 叠穿组合、bookmark 保存搭配）+ 文字按钮"去我的衣柜"（arrow-right）；背景加一条裁缝虚线。
- **底部 CTA 带**：陶土棕底（`--brand`）+ 米白衬线字"把今天想穿的，提前放进衣橱。"+ 米白按钮"开始整理"；圆角 28px，内部虚线描边装饰；移动端纵向排列。
- 现有 `enter()` 跳转逻辑不变（已登录→衣柜，未登录→登录）。

### 5.7 登录 / 注册（LoginView / RegisterView）

- 使用 `AuthShell`：桌面两列（左 0.95fr 品牌面板 / 右 1.05fr 表单），最大宽度 1040px，最小高度约 620px。
- 左侧品牌面板：浓缩咖啡底 `--ink` + 米白文字；顶部小眉题 `WARDROBE ATELIER`；衬线引语"衣橱不是仓库，是你每天的风格手账。"；中部插画（登录用 `vintage-iron.svg`，注册用 `tailor-sewing.svg`）放在米白/亚麻色相框内；底部 3 个关键词小标签（整理 / 叠穿 / 推荐）。圆角 28px，内层 1px 半透明虚线。
- 右侧表单：`PageHeader` 风格的标题（登录"欢迎回来"、注册"创建账号"）+ 副标题；输入框带图标前缀（user / email / lock）与可见 label；密码框保持 `type=password`；提交按钮全宽（arrow-right 图标，loading 时旋转 spinner）；底部链接；登录页保留"演示账号：demo / demo1234"提示，做成虚线边框的小纸条。
- 输入框 focus：`border-color: --brand` + `box-shadow: var(--focus-ring)`；错误信息用 `--danger` + warning 图标。
- 移动端 ≤860px：隐藏左侧品牌面板（或缩为顶部 120px 品牌条），表单卡片占满宽度，`AuthShell` 背景加纸纹与角标。

### 5.8 衣柜（WardrobeView）

- **页头**：`PageHeader`：eyebrow `MY WARDROBE`、标题"我的衣柜"、副标题保留"共 N 件衣物 · 第 x / y 页"；右侧按钮：主按钮"添加衣服"（plus 图标，保留 `openCreate`）、次按钮"批量添加"（upload 图标，保留 `openBatch`）。按钮文案保留，测试/用户习惯不变。
- **概览条**（有衣物时显示）：左侧大数字 `total` + "件衣物"、当前页/总页数；右侧"本页色板"（当前页衣物去重后的颜色圆点 + 颜色名）和"本页部位"（去重部位图标 + 标签）。只基于当前页数据计算，不新增 API，不伪造全库统计。
- **筛选区**：放在一张浅色卡片里：
  - 第一行：搜索框（search 图标 + 输入框 + 有内容时显示 close 清除按钮）+ 季节下拉（date 图标）+ 场合下拉（star 图标）。
  - 第二行：部位 chip 组（全部 / 上装 t-shirt / 下装 trousers / 鞋履 shoes / 配饰 handbag）；选中 chip 用 `--brand` 底 + 米白字；横向可滚动不换行；有筛选条件时显示"重置筛选"按钮（refresh 图标）。
  - `filters` 对象字段名与 watch 逻辑保持不变，确保请求参数与分页重置行为不变。
- **GarmentCard**：
  - 卡片：`--surface`、1px `--line`、20px 圆角、`--shadow-sm`；顶部 thumb 3:4，背景 `--surface-2` 加轻微亚麻纹理；顶部一条细木杆 + 小挂钩装饰（CSS 伪元素）；图片 `object-fit: contain; padding: 10px`，不裁切。
  - 部位徽标：左上角米白胶囊（图标 + 文字），带轻微阴影；颜色圆点保留。
  - 操作按钮：右上/右下浮层，`edit` / `trash` 图标；默认 opacity 0 + translateY(4px)，hover / focus-within / 触摸设备（`@media (hover: none)`）常显；每个按钮 36px 视觉 + 44px 热区，`aria-label="编辑 xxx"` / `aria-label="删除 xxx"`；`@click.stop` 保留。
  - 选中态（搭配板衣柜）：`check` 图标圆形徽标（spring 弹入），边框 `--brand`，`--brand-soft` 外环，卡片轻微抬升；可键盘 Enter/Space 切换。
  - 信息区：名称用衬线 16px 单行省略；标签为小胶囊（颜色/季节/场合），字号 11–12px；hover 卡片 `translateY(-4px)` + `--shadow-md`，thumb 图片 `scale(1.03)`（200ms）。
  - 入场：`--i` 序号错落（0–11，40ms 间隔）；reduced-motion 关闭。
- **加载 / 空 / 错误**：
  - 加载：6 张骨架卡（thumb 3:4 + 两行条），shimmer 1.4s；reduced-motion 静态浅色块。
  - 空：`LottiePlayer name="hanger"`（160px，若 reduced-motion 则静态衣架图标）+ "衣柜还是空的" + 说明 + 两个按钮（upload 上传第一件 / plus 批量添加），保留原按钮文案。
  - 错误：warning 图标 + 文案 + "重试"按钮（refresh 图标）。
- **分页**：圆形/胶囊按钮，arrow-left / arrow-right 图标 + 文字；中间页码；禁用态降低透明度并 `cursor: not-allowed`。
- **弹窗**：`.modal` 背景改 `rgba(43,33,27,.46)` + `backdrop-filter: blur(6px)`；`.modal-card` 用 `--surface`、24px 圆角、`--shadow-lg`，顶部小眉题 `NEW PIECE` / `EDIT PIECE` + 标题 + 关闭按钮（close 图标，44px 热区）；进入动画 `modal-in`（scale .96→1 + translateY 8px，280ms `--ease-spring`）；Esc 关闭（保留点击遮罩关闭）。批量弹窗宽 980px。
- **GarmentForm**：上传预览框改缝线虚线 + upload 图标占位；"清理图片"按钮加 magic-wand 图标；AI 按钮加 magic-wand 图标；输入框加图标前缀（可用 CSS 背景或包裹 span，不改变 `input` 的 v-model 与 select 结构）；按钮加图标（取消 close、保存 save）。字段顺序与校验不变。
- **GarmentBatchForm**：拖拽区改缝线虚线 + upload 图标 + 大标题；工具栏 chip 化；每行卡片化（`--surface`、圆角 16px、边框）；状态徽标沿用 `st-*` 类名与文案，颜色换新语义色；"清理"按钮加 magic-wand 图标；底部计数与保存按钮加 save 图标。
- **ImageCleanupDialog**：保留 Teleport 与所有 class；背景/弹窗换新 token；工具栏按钮 chip 化、active 用 `--brand`；画布区用深色/亚麻棋盘背景；底部按钮加 check/close 图标；所有 `cleanup-*` class 不变。

### 5.9 搭配板（OutfitView + OutfitBoard / OutfitStage / CardDeck / OutfitDeckOverlay）

- **页头**：`PageHeader`：eyebrow `STYLE LAB`、标题"搭配板 / 编辑搭配"、副标题；右侧"我的搭配"链接（bookmark 图标）。
- **布局**：桌面 `grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr)`，gap 24px；左侧 picker 卡片 `position: sticky; top: calc(var(--header-h) + 20px); max-height: calc(100vh - 110px); display: flex; flex-direction: column`；内部 grid 滚动；≤960px 取消 sticky、单列。
- **左侧衣柜 Picker**：
  - 头部：标题"我的衣柜" + 数量胶囊；下方搜索框（search 图标，按名称本地过滤）+ 部位 chip 组（全部/上装/下装/鞋履/配饰，使用图标）；只影响本地展示，不改后端请求。
  - 网格：`repeat(auto-fill, minmax(128px, 1fr))`；复用 `GarmentCard selectable`；无匹配时显示 EmptyState 小提示"没有匹配的衣物"。
  - 已加入的卡片显示 `check` 徽标与"已加入"小标签；点击切换加入/移出，保持 `toggleGarment` 逻辑。
- **右侧 Builder**：
  - 元信息区：搭配名称输入（衬线大字输入框或 18px 衬线）、季节/场合下拉（date/star 图标）排成一行；卡片样式为"look 标题区"。
  - **OutfitStage**：画布背景改为"裁缝台"：`--surface-2` 底 + 细网格/虚线内框 + 四角裁缝标记；圆角 24px；保持 `aspect-ratio: 3/4` 与内部定位逻辑不变。顶部操作按钮改为浮动胶囊工具栏（保留 `.stage-reset-all` / `.stage-download` / `.stage-expand` 及文字）：自动排版全部（refresh）、下载整套图（download）、展开 N 件（expand）。
  - 选中衣物：虚线描边 `--brand`，缩放圆点保留；选中工具条改为底部浮动卡片（保留 `.stage-toolbar` 与 `.act-*` 类、按钮文字）：翻转（repeat）、放大（zoom-in）、缩小（zoom-out）、内一层/外一层（layers 图标，可用方向修饰）、重置单件（refresh）、移除（trash，危险色）。
  - 空画布：居中衣架线稿/静态图标 + 文案"还没有衣物，从左侧衣柜点选加入，拼出整套搭配"（保留 `.stage-empty` 与"还没有衣物"文案）。
  - 衣物加入时 `.stage-item` 挂载动画 `item-in`（scale .92→1 + opacity，320ms spring）；拖动/缩放过程中不加 left/top 过渡，保证跟手。
  - `OutfitDeckOverlay`：保留 `.ov-*` 结构与 aria-label；backdrop blur + 新阴影；关闭按钮用 close 图标（保留 `.ov-close` 与 aria-label"关闭"）；左右箭头用 arrow-left/right 图标；卡片圆角与背景换新 token；进入动画 `modal-in`。
- **CardDeck**：保留 `.deck-*`、`.slide-*`、`.deck-pill` 文本；卡片头加部位图标（t-shirt/trousers/shoes/handbag）+ 数量胶囊；空态加部位图标；收起态箭头用 arrow-left/right 图标（保留 aria-label"往内一层/往外一层"）；`.deck-remove` 内用 close 图标（保留 aria-label"移除xxx"）；展开态按钮加图标但保留文字"往里一层/往外一层/移除"。
- **底部操作条**：左侧计数（layers 图标 + "共 N 件"）；右侧"清空"（ghost，trash 图标）与"保存搭配"（主按钮，save 图标，loading 时 spinner + "保存中…"）。保存成功：`useToast().success('搭配已保存', { lottie: 'success' })` 后 `router.push({ name: 'outfits' })`；保存失败仍用内联错误（warning 图标 + 文案）。

### 5.10 我的搭配（OutfitListView）

- **页头**：`PageHeader`：eyebrow `LOOKBOOK`、标题"我的搭配"、副标题"你保存的所有 look"；右侧主按钮"新建搭配"（plus 图标）。
- **卡片网格**：`repeat(auto-fill, minmax(290px, 1fr))`，gap 22px；卡片为"杂志封面"：
  - 预览区：`OutfitLookCanvas` 保持 3:4；外框 `--surface-2` 内边距 12px；左上角编号胶囊 `LOOK 01`（按索引）；右上角件数胶囊（layers 图标 + N 件）；hover 时预览图轻微放大 1.02（只对 canvas 容器做 transform）。
  - 信息区：标题衬线 20px；元信息胶囊（date 季节、star 场合、layers 件数）；衣物小标签保留颜色圆点 + 名称；操作按钮"编辑"（edit 图标，主色文字）与"删除"（trash 图标，危险色），触摸端常显。
  - 入场：`--i` 错落 45ms；hover 抬升 4px + `--shadow-md`。
- **状态**：加载 6 张骨架卡；空状态用 `LottiePlayer name="hanger"` 或 `vintage-iron.svg`（二选一，建议 hanger 小尺寸 + 文案"还没有保存过搭配" + "去搭配"按钮）；错误 warning 图标 + 文案。

### 5.11 今日推荐（RecommendView）

- **页头**：`PageHeader`：eyebrow `DAILY EDIT`、标题"今日推荐"、副标题"根据你的衣柜和标签规则，生成可穿的搭配"。
- **控制区**：一张横向卡片：季节下拉（date 图标）、场合下拉（star 图标）、主按钮"换一批"（refresh 图标，loading 时旋转 + "生成中…"）；右侧小字提示"按当前衣柜实时生成 · 不保存"。
- **加载**：3 张骨架 Look 卡（顶部 3:4 预览骨架 + 两行文字条）+ 居中一行"正在为你挑选…"（magic-wand 图标轻微摇摆）；reduced-motion 静态。
- **结果卡**：编号 `LOOK 01/02/03` 胶囊 + 标题"今日推荐 N"；预览区改用 `OutfitLookCanvas`：将推荐条目映射为 board（`boardFromItems(o.items)`，条目已有 `slot/sort_order/image_url/name/color`，`OutfitLookCanvas` 取最外层绘制）；下方色板条（去重颜色圆点）；衣物标签列表；主按钮"载入搭配板微调"（arrow-right 图标），保留 `loadToBoard` 逻辑与文案。
- **空/错误**：空状态 EmptyState（icon star/magic-wand）+ 现有文案"暂没有符合条件的搭配，先去衣柜补充衣物吧" + "去衣柜"按钮；错误 warning 图标 + 文案。
- 卡片入场 stagger 60ms；"换一批"点击时结果区短暂 `is-shuffling`（轻微上移淡出 120ms）再显示新结果，避免生硬跳变；reduced-motion 关闭。

### 5.12 设置（SettingsView）

- **页头**：`PageHeader`：eyebrow `PREFERENCES`、标题"设置"、副标题。
- **布局**：最大宽度 1040px，两列 `0.9fr / 1.1fr`，gap 24px；≤900px 单列。
- **左栏说明卡**：`--surface`、圆角 24px；顶部图标容器（magic-wand）+ 标题"AI 识图（可选）"；状态徽标保留 `data-testid="ai-status"` 与全部文案（未配置 / 已配置 / 来源 / 掩码 Key / 模型）；说明段落与兼容模型列表；底部 `vintage-iron.svg` 小插画（约 150px）作为装饰（`aria-hidden="true"`）。
- **右栏表单卡**：Base URL（link 图标前缀）、API Key（lock 图标前缀，保持 `type=password`、autocomplete off）、测试连接按钮（refresh 图标，保留文案"测试连接并获取模型"）、测试成功提示（check 图标）、模型下拉（magic-wand 或 layers 图标，保持 `<select>`）、保存按钮（save 图标，保留"保存设置"）、恢复 `.env` 默认（refresh 图标，保留"恢复 .env 默认"）。所有 v-model、校验、API 调用、按钮文案不变。
- 状态徽标：未配置用中性 `--surface-2` + `--muted`；已配置用 `--olive-soft` + `--olive`；测试成功用 `--success`；错误用 `--danger`。

### 5.13 动效规范

| 动效 | 触发 | 属性与幅度 | 时长 / 缓动 | reduced-motion |
| --- | --- | --- | --- | --- |
| 路由转场 | 路由变化 | opacity 0→1 + translateY(10px→0)；离场 opacity→0（更快） | 入场 280ms `--ease-out`；离场 160ms ease-in | 仅 120ms 透明度或无动画 |
| Header 收缩 | scrollY > 16 | 高度 72→60、加 `--shadow-sm` | 220ms `--ease-out` | 保持高度不变，仅变色 |
| Hero 入场 | 首页挂载 | 子元素 opacity + translateY(16px)，依次 delay 60–90ms | 520ms `--ease-out`，总 ≤900ms | 直接终态 |
| Hero 漂浮 | 循环 | translateY ±6px、rotate ±0.6deg | 6–8s ease-in-out alternate | 关闭 |
| 滚动显现 | 进入视口 15% | opacity 0→1 + translateY(18px) | 500ms `--ease-out`，once | 直接可见 |
| 卡片悬停 | hover / focus-within | translateY(-4px) + `--shadow-md`；图片 scale 1.03 | 200ms `--ease-out` | 关闭位移，保留边框/阴影 |
| 卡片入场 | 挂载 / 列表刷新 | opacity + translateY(14px) + scale(.98→1)，`--i` × 40ms | 360ms `--ease-out` | 关闭 |
| 筛选 chip | 点击 | 背景/文字色过渡；滑块指示可选 | 180ms | 关闭过渡 |
| 弹窗 | 打开 / 关闭 | backdrop 淡入；dialog scale(.96→1) + translateY(8px→0) | 入 280ms `--ease-spring`；出 160ms | 仅淡入淡出 |
| Toast | 触发 | 从上方/右侧滑入 + 淡入；退出反向 | 260ms `--ease-out` | 仅淡入淡出 |
| 选中徽标 | 选中卡片 | scale(.6→1) + 淡入 | 220ms `--ease-spring` | 关闭 |
| Lottie | 首页 / 成功 Toast | 循环 / 播放一次；离屏暂停 | 由 JSON 自身帧率控制 | 不加载 Lottie，显示静态图标 |
| 按钮 loading | 异步操作 | spinner 旋转 800ms linear | 持续到结束 | 允许旋转（功能性反馈） |

- 只动画 `transform`、`opacity`、`filter`、颜色/阴影；不动画 `width/height/top/left`（Header 收缩用 padding/height 可接受，需保持 60fps；如卡顿改为内部元素缩放）。
- 退出动画始终短于进入动画；弹窗/抽屉/Toast 不阻塞路由与数据请求。
- 全局 `@media (prefers-reduced-motion: reduce)`：关闭循环动画、错落延迟、悬停位移与页面位移动画；Lottie 走静态分支；`scroll-behavior: auto`。

### 5.14 可访问性与响应式

- 每个页面一个 `h1`；章节用 `h2`，卡片标题 `h3`；`PageHeader` 统一输出 `h1`。
- 焦点可见：所有可交互元素 `:focus-visible` 使用 `outline: 2px solid var(--brand); outline-offset: 2px` 或 `--focus-ring`；不全局 `outline: none`。
- 跳过链接"跳到主要内容"在键盘聚焦时显示在左上角。
- 图标按钮 `aria-label`；纯装饰图标/插画 `aria-hidden="true"` 或 `alt=""`；Lottie 装饰 `aria-hidden`；Toast `role="status"`。
- 表单 label 可见；错误信息紧邻字段/表单顶部；输入框保留原生类型与 autocomplete。
- 触摸热区 ≥44×44px；卡片操作在 `@media (hover: none)` 下常显。
- 断点：`1240px` 容器；`≤960px` 搭配板/设置单列；`≤860px` 导航抽屉/登录左栏隐藏；`≤700px` 首页统计 2×2、功能卡单列、衣柜网格 2 列；`≤480px` 衣柜网格 2 列（min 140px）、按钮可换行；确保 375px 宽度无横向滚动。
- 弹窗在移动端 `max-height: 92vh; overflow: auto;`，宽度 `calc(100vw - 24px)`。
- 所有页面 body 背景 `--bg` + 极淡纸纹（内联 SVG 或 repeating-linear-gradient，opacity ≤0.35），不遮挡内容。

### 5.15 文件变更清单

**新增**
- `frontend/src/styles/tokens.css`、`base.css`、`motion.css`、`components.css`
- `frontend/src/components/BaseIcon.vue`、`LottiePlayer.vue`、`SiteHeader.vue`、`SiteFooter.vue`、`PageHeader.vue`、`EmptyState.vue`、`ToastHost.vue`、`AuthShell.vue`
- `frontend/src/composables/useToast.js`、`useReveal.js`
- `frontend/src/utils/icons.js`、`lottie.js`
- `frontend/public/favicon.svg`
- 测试：`base-icon.spec.js`、`lottie-player.spec.js`、`home-view.spec.js`、`toast.spec.js`（可按实施情况合并）

**修改**
- `frontend/src/main.js`（引入样式）、`frontend/src/App.vue`（壳层/转场/页脚/Toast）、`frontend/index.html`
- `frontend/src/views/HomeView.vue`、`LoginView.vue`、`RegisterView.vue`、`WardrobeView.vue`、`OutfitView.vue`、`OutfitListView.vue`、`RecommendView.vue`、`SettingsView.vue`
- `frontend/src/components/GarmentCard.vue`、`OutfitBoard.vue`、`OutfitStage.vue`、`CardDeck.vue`、`OutfitDeckOverlay.vue`、`GarmentForm.vue`、`GarmentBatchForm.vue`、`ImageCleanupDialog.vue`、`OutfitLookCanvas.vue`（仅外框样式，不改绘制逻辑）
- `frontend/package.json`（新增 `lottie-web`）、`package-lock.json`
- `README.md`（界面与素材来源说明）
- 现有测试仅在 DOM 结构确有调整时同步更新选择器，不改变断言意图

**不改**
- `backend/` 全部、数据库、`src/api/*`、`src/stores/*`、`src/utils/outfit-*.js`（除新增图标/lottie 工具）、`src/router/index.js` 路由表（仅可加 `scrollBehavior` 或在 App 中处理滚动）。

## 6. 用户已确定的要求

- 视觉方向：A「法式复古衣橱 / 时装手账」；要丰富、有材质层次，不要极简。
- 图标库：IconScout 连接器（已下载 22 图标 + 2 Lottie + 2 插画）；剩余 16 图标用 Phosphor 补齐（已下载）；全部本地化。
- 动效：要有动画、流畅；接受 `lottie-web` 依赖；不用 GSAP/Lenis。
- 范围：全站统一改；现有功能、接口、测试保持可用。
- 素材：用户已确认 42 个素材清单并同意下载。

## 7. 留给建造者的决定（已先定，可复查）

- 中文标题使用系统宋体栈，不引入中文字体包；英文点缀用 Georgia，避免外网字体请求。
- `BaseIcon` 采用 Vite `?raw` glob + `v-html` 渲染，不生成 38 个单文件组件；只处理本地可信 SVG。
- Lottie 颜色在运行时深拷贝后重映射，不直接改原始 JSON 文件；`hanger.json` 保留深色吊牌卡造型作为 Hero 吊牌，不强行抠透明底。
- `LottiePlayer` 在 jsdom / reduced-motion 下走静态图标分支；不引入测试专用的 Lottie mock 依赖。
- 推荐页改用 `OutfitLookCanvas` 复用整套图绘制，推荐条目直接传给 `boardFromItems`（无需改后端字段）。
- 衣柜概览只展示总数、页码、本页色板/部位，不新增后端统计接口。
- Toast 用于保存成功、设置保存、复制等非阻塞反馈；删除确认继续使用 `window.confirm`，避免改变现有测试与交互。
- 不迁移已有 `ImageCleanupDialog` / `OutfitDeckOverlay` 的 Teleport 结构，只更新样式与动画，降低回归风险。

## 8. 验收清单

- [ ] `npm run test:unit -- --run` 全部通过（原有 99 个 + 新增测试）；`npm run build` 通过；`npm run lint` 通过；后端 `npm test` 仍全部通过（未改后端）。
- [ ] 全站 8 个路由页面视觉统一：导航、页脚、页头、按钮、输入框、弹窗、空状态、加载态、错误态均使用新 token。
- [ ] `index.html` 标题为"衣柜搭配 · Wardrobe Atelier"，favicon 为衣架 SVG；`lang="zh-CN"`。
- [ ] 首页有 Hero 场景、Lottie 衣架、漂浮吊牌、数据条、三步功能卡、插画手账区、底部 CTA；滚动显现与入场动画流畅，无布局抖动。
- [ ] 登录/注册为左右分栏，含插画、图标输入框、错误提示；移动端单列可用。
- [ ] 衣柜页有概览条、图标筛选 chip、搜索清除、卡片图标操作、骨架屏、Lottie 空状态、分页图标；添加/批量/清理/编辑/删除全部可用。
- [ ] 搭配板：左侧可搜索/按部位筛选；画布为裁缝台风格；选中工具条与卡组按钮全部图标化且保留文字/aria-label；拖动/缩放/翻转/层序/删除/保存/展开正常；保存成功出现带成功 Lottie 的 Toast。
- [ ] 我的搭配：封面编号、元信息图标、整套图预览、hover 动效、空状态正常。
- [ ] 今日推荐：控制区图标化、加载骨架、整套图预览、色板条、换一批动效、载入搭配板正常。
- [ ] 设置：左右分栏、状态徽标、测试连接/保存/恢复默认正常；`data-testid="ai-status"` 与所有文案保留。
- [ ] 响应式：375 / 768 / 1024 / 1440px 无横向滚动；移动端导航抽屉可开合、Esc 关闭；触摸端操作按钮可见。
- [ ] 无障碍：对比度达标、键盘焦点可见、图标按钮有 aria-label、跳过链接可用、`prefers-reduced-motion` 下无循环/位移动画且 Lottie 不加载。
- [ ] 断网/未配置 AI 时页面仍正常显示图标、插画、静态 Lottie 兜底与本地估算；不出现外网字体/图标请求。
- [ ] 浏览器手动回归：注册登录 → 上传/批量/清理 → 衣柜筛选 → 搭配板叠穿/拖动/保存 → 我的搭配 → 今日推荐载入 → 设置测试连接/保存，全流程无控制台错误。

## 9. 实施阶段建议

1. **基础设施**：tokens/styles、`BaseIcon`、`LottiePlayer`、`SiteHeader`/`SiteFooter`/`ToastHost`、`App.vue`、`index.html`、favicon；先跑通现有测试与构建。
2. **首页 + 登录/注册 + `AuthShell`/`PageHeader`/`EmptyState`**：完成最大视觉面与公共组件。
3. **衣柜 + `GarmentCard` + 表单/批量/清理弹窗**：替换字符图标、统一弹窗与卡片。
4. **搭配板 + 我的搭配**：Picker 搜索/筛选、画布与卡组换肤、保存成功 Toast。
5. **今日推荐 + 设置 + 收尾**：推荐整套图、设置分栏、响应式/无障碍/动效细节、全量测试与手动回归、README 更新。
