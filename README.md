# 衣柜搭配系统（Wardrobe Outfit Planner）

一个解决"衣服很多却不知道怎么搭"的全栈 Web 作品：上传自己的衣服、在搭配板上叠穿组合、获取基于标签规则的搭配推荐。

> 技术栈：Vue3 + Vite + Vue Router + Pinia（前端） / Node + Express + MySQL（后端）
> 本作品为《前端框架应用开发》项目化考核作品，独立完成。

## 目录结构

```
.
├── docs/        规范与实现计划（SPEC / ARCHITECTURE / API / 设计 / 计划）
├── frontend/    Vue3 + Vite 前端工程
├── backend/     Express + MySQL 后端工程（待建）
└── Ref/         考核要求与参考资料
```

## 快速开始

```bash
# 前端
cd frontend
npm install
npm run dev        # 开发
npm run build      # 构建
npm run test:unit -- --run   # 单元测试
```

后端与数据库配置见后续补充的 `backend/README` 与 `.env.example`。

## 功能规划（MVP）

- 注册登录 + JWT 鉴权 + 数据隔离
- 衣柜：上传图片、打标签（部位/颜色/季节/场合/层级）、筛选分页、CRUD
- 搭配板：四个部位组的叠穿层栈，拖动调序，保存为 look
- 规则推荐：按季节/场合生成搭配，可载入搭配板微调

详细规格见 `docs/specs/SPEC.md`，实现计划见 `docs/plans/2026-12-15-wardrobe-implementation.md`。

## Git 说明

本目录是**独立 Git 仓库**，不并入父目录仓库。
