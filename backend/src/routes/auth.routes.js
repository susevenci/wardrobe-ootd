import { createAuthController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middlewares/auth.js'

export function mountAuthRoutes(app, repo) {
  const c = createAuthController(repo)
  app.post('/api/auth/register', c.register)
  app.post('/api/auth/login', c.login)
  app.get('/api/auth/me', requireAuth, c.me)
}
