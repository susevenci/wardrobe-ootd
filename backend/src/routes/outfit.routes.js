import { createOutfitController } from '../controllers/outfit.controller.js'
import { requireAuth } from '../middlewares/auth.js'

export function mountOutfitRoutes(app, repo) {
  const c = createOutfitController(repo)
  app.use('/api/outfits', requireAuth)
  app.post('/api/outfits', c.create)
  app.get('/api/outfits', c.list)
  app.get('/api/outfits/:id', c.get)
  app.put('/api/outfits/:id', c.update)
  app.delete('/api/outfits/:id', c.remove)
}
