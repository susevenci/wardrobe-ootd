import { createGarmentController } from '../controllers/garment.controller.js'
import { requireAuth } from '../middlewares/auth.js'
import { uploadImage } from '../middlewares/upload.js'

export function mountGarmentRoutes(app, repo, saveImage) {
  const c = createGarmentController(repo, saveImage)
  app.use('/api/garments', requireAuth)
  app.post('/api/garments', uploadImage, c.create)
  app.get('/api/garments', c.list)
  app.get('/api/garments/:id', c.get)
  app.put('/api/garments/:id', uploadImage, c.update)
  app.delete('/api/garments/:id', c.remove)
}
