import { createAuthService } from '../services/auth.service.js'
import { asyncHandler } from '../middlewares/error.js'

export function createAuthController(repo) {
  const service = createAuthService(repo)
  return {
    register: asyncHandler(async (req, res) => {
      const user = await service.register(req.body)
      res.status(201).json({ code: 0, message: 'ok', data: user })
    }),

    login: asyncHandler(async (req, res) => {
      const data = await service.login(req.body)
      res.json({ code: 0, message: 'ok', data })
    }),

    me: asyncHandler(async (req, res) => {
      const user = await service.me(req.user.userId)
      res.json({ code: 0, message: 'ok', data: user })
    })
  }
}
