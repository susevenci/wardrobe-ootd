// 路由汇总：各阶段在此挂载
import { mountAuthRoutes } from './auth.routes.js'
import { mountGarmentRoutes } from './garment.routes.js'
import { mountOutfitRoutes } from './outfit.routes.js'
import { mountRecommendRoutes } from './recommend.routes.js'
import { mountAiRoutes } from './ai.routes.js'

export function mountRoutes(app, repo, saveImage, opts = {}) {
  mountAuthRoutes(app, repo)
  mountGarmentRoutes(app, repo, saveImage)
  mountOutfitRoutes(app, repo)
  mountRecommendRoutes(app, repo)
  mountAiRoutes(app, repo, opts)
}
