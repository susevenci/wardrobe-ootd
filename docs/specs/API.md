# 衣柜搭配系统 — API 设计 (API)

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.0 |
| 日期 | 2026-12-15 |
| 关联文档 | SPEC.md / ARCHITECTURE.md |

## 1. 通用约定

- Base URL：`/api`
- 请求/响应格式：JSON（`multipart/form-data` 仅用于图片上传）。
- 鉴权：除注册/登录外，所有接口需 `Authorization: Bearer <token>`。
- 成功响应：`{ "code": 0, "message": "ok", "data": ... }`
- 失败响应：`{ "code": <非0>, "message": "错误描述" }`
- 分页：`?page=1&pageSize=12`，返回 `{ list, total, page, pageSize }`。

### 错误码

| code | 含义 |
| --- | --- |
| 0 | 成功 |
| 400 | 参数错误 |
| 401 | 未登录 / Token 无效 |
| 403 | 越权访问 |
| 404 | 资源不存在 |
| 409 | 冲突（如用户名已存在） |
| 500 | 服务端错误 |

## 2. 认证接口

### POST /api/auth/register
注册。Body：`{ username, email, password }`。返回用户信息（不含密码）。
失败：409 用户名/邮箱已存在。

### POST /api/auth/login
登录。Body：`{ account, password }`（account 可为用户名或邮箱）。返回 `{ token, user }`。

### GET /api/auth/me
获取当前用户。返回 `{ id, username, email }`。

## 3. 衣服接口

### POST /api/garments
新增衣服（`multipart/form-data`）。字段：`image`(文件)、`name`、`slot`、`color`、`season`、`occasion`、`layer`(可选)。返回新增记录。

### GET /api/garments
分页列表。Query：`page`, `pageSize`, `slot`, `season`, `occasion`, `keyword`。按当前用户过滤。返回分页对象。

### GET /api/garments/:id
详情。非本人数据返回 403/404。

### PUT /api/garments/:id
编辑（`multipart/form-data`，`image` 可选，不传则保留原图）。

### DELETE /api/garments/:id
删除，级联清理 `outfit_items` 中引用。

## 4. 搭配接口

### POST /api/outfits
保存搭配。Body：
```json
{
  "name": "周一通勤",
  "season": "autumn",
  "occasion": "work",
  "items": [
    { "garmentId": 3, "slot": "top", "sortOrder": 0 },
    { "garmentId": 7, "slot": "top", "sortOrder": 1 },
    { "garmentId": 12, "slot": "bottom", "sortOrder": 0 }
  ]
}
```
校验：所有 `garmentId` 必须属于当前用户。返回搭配详情（含 items，带衣服信息）。

### GET /api/outfits
我的搭配列表，分页。

### GET /api/outfits/:id
搭配详情（含分层 items，按 `slot` + `sort_order` 排序，附带每件衣服的字段）。

### PUT /api/outfits/:id
编辑搭配（更新名称与 items，全量替换 items）。

### DELETE /api/outfits/:id
删除搭配。

## 5. 推荐接口

### POST /api/recommendations
生成推荐。Body：`{ season, occasion, count? }`。
返回：`Outfit[]`（结构同搭配详情，但不持久化；前端可"载入搭配板"再保存）。
算法见 ARCHITECTURE.md 第 6 节。

## 6. 图片静态资源

- `GET /uploads/<filename>` — Express 静态托管上传图片。
