import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { errorHandler } from './middlewares/error.js'
import { createRepository } from './repositories/index.js'
import { mountRoutes } from './routes/index.js'

export function createApp({ repository, saveImage, aiFetch } = {}) {
  const app = express()
  const repo = repository || createRepository()

  app.use(cors({ origin: config.corsOrigin }))
  app.use(express.json())

  // 健康检查（无需鉴权）
  app.get('/api/health', (_req, res) => {
    res.json({ code: 0, message: 'ok', data: { status: 'up' } })
  })

  // 业务路由（注入仓储、图片落盘器与 AI 请求实现）
  mountRoutes(app, repo, saveImage, { aiFetch })

  // 静态图片
  app.use('/uploads', express.static('uploads'))

  // 404
  app.use((_req, res) => {
    res.status(404).json({ code: 404, message: '接口不存在' })
  })

  app.use(errorHandler)
  return app
}

export default createApp
