import { createAiController } from '../controllers/ai.controller.js'
import { requireAuth } from '../middlewares/auth.js'
import { uploadImage } from '../middlewares/upload.js'

export function mountAiRoutes(app, repo, opts = {}) {
  const c = createAiController(repo, opts)
  app.use('/api/ai', requireAuth)
  app.get('/api/ai/settings', c.getSettings)
  app.put('/api/ai/settings', c.saveSettings)
  app.delete('/api/ai/settings', c.resetSettings)
  app.post('/api/ai/test', c.test)
  app.post('/api/ai/recognize', uploadImage, c.recognize)
}