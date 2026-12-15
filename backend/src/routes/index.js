// 路由汇总：各阶段在此挂载
import { mountAuthRoutes } from './auth.routes.js'

export function mountRoutes(app, repo) {
  mountAuthRoutes(app, repo)
  // 后续阶段：garments / outfits / recommendations
}
