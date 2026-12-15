import { createRecommendController } from '../controllers/recommend.controller.js'
import { requireAuth } from '../middlewares/auth.js'

export function mountRecommendRoutes(app, repo) {
  const c = createRecommendController(repo)
  app.post('/api/recommendations', requireAuth, c.generate)
}
