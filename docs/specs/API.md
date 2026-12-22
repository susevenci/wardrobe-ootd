# 衣柜搭配系统 — API 设计 (API)

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.1 |
| 日期 | 2026-12-16 |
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
    { "garmentId": 3, "slot": "top", "sortOrder": 0, "layout": { "x": 375, "y": 290, "scale": 1, "flipH": false } },
    { "garmentId": 7, "slot": "top", "sortOrder": 1, "layout": null },
    { "garmentId": 12, "slot": "bottom", "sortOrder": 0 }
  ]
}
```
- `items[].layout`（可选）：该搭配项在自由画布中的位置/缩放/水平翻转，`null` 或缺省表示按自动排版展示。
  - 结构 `{ x, y, scale, flipH }`：`x` ∈ [0, 750]、`y` ∈ [0, 1000]、`scale` ∈ [0.2, 3] 均为有限数字；`flipH` 为布尔（可缺省，默认 `false`）；仅保留这四个白名单键（其他键忽略）。
  - 非法类型、越界返回 400。
- 校验：所有 `garmentId` 必须属于当前用户。返回搭配详情（含 items，带衣服信息及 `layout`：`{ x, y, scale, flipH }` 或 `null`）。

### GET /api/outfits
我的搭配列表，分页。

### GET /api/outfits/:id
搭配详情（含分层 items，按 `slot` + `sort_order` 排序，附带每件衣服的字段与 `layout`）。

### PUT /api/outfits/:id
编辑搭配（更新名称与 items，全量替换 items）。items 结构与 `layout` 校验同 `POST /api/outfits`，响应 item 同样包含 `layout`。

### DELETE /api/outfits/:id
删除搭配。

## 5. 推荐接口

### POST /api/recommendations
生成推荐。Body：`{ season, occasion, count? }`。
返回：`Outfit[]`（结构同搭配详情，但不持久化；前端可"载入搭配板"再保存）。
算法见 ARCHITECTURE.md 第 6 节。

## 6. AI 设置与识图接口

均需登录。API Key 只存后端，响应中只返回掩码（`••••1234`），不下发明文。

### GET /api/ai/settings
返回当前 AI 配置状态：
```json
{
  "enabled": true,
  "source": "user",
  "base_url": "https://api.siliconflow.cn/v1",
  "model": "Qwen/Qwen2.5-VL-7B-Instruct",
  "has_api_key": true,
  "api_key_masked": "••••abcd"
}
```
- `enabled`：是否可用（用户保存过 key 或 `.env` 配了 `AI_API_KEY`）。
- `source`：`user`（设置页保存）/ `env`（来自后端 `.env`）/ `none`。

### PUT /api/ai/settings
保存 AI 配置。Body：`{ base_url, api_key?, model }`。
- `base_url` 必须为 http(s) 地址，`model` 必填；`api_key` 留空则沿用已有 key（用户保存的或 `.env` 的）。
- 返回同 `GET /api/ai/settings`（Key 仍只回掩码）。

### DELETE /api/ai/settings
恢复 `.env` 默认：删除用户保存的设置，返回同 `GET /api/ai/settings`。

### POST /api/ai/test
测试连接并拉取模型列表。Body：`{ base_url?, api_key? }`（均可省略，省略时使用已保存配置；`api_key` 留空沿用已保存 key）。
- 后端请求 `GET {base_url}/models`（10s 超时），返回 `{ models: string[] }`。
- 失败：401/403 →「API Key 无效」；404 →「地址不对，找不到 /models」；超时 →「连接超时」。

### POST /api/ai/recognize
上传图片识图。`multipart/form-data`，字段 `image`(文件)。
- 后端用已配置模型请求 `{base_url}/chat/completions`（30s 超时），解析模型返回的 JSON，字段白名单回退：`slot`→`top`、`color`→`other`、`season`→`all`、`occasion`→`all`、`layer`→`na`，`name` 截断 30 字。
- 返回 `data`：`{ name, slot, color, season, occasion, layer }`。
- 未配置 AI 时返回 400；上游失败返回 502。

## 7. 图片静态资源

- `GET /uploads/<filename>` — Express 静态托管上传图片。
