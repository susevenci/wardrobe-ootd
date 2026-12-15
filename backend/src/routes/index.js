// 路由汇总：各阶段在此挂载
import { mountAuthRoutes } from './auth.routes.js'
import { mountGarmentRoutes } from './garment.routes.js'

export function mountRoutes(app, repo, saveImage) {
  mountAuthRoutes(app, repo)
  mountGarmentRoutes(app, repo, saveImage)
  // 后续阶段：outfits / recommendations
}
