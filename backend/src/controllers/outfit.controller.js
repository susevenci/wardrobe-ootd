import { createOutfitService } from '../services/outfit.service.js'
import { asyncHandler } from '../middlewares/error.js'

export function createOutfitController(repo) {
  const service = createOutfitService(repo)
  return {
    create: asyncHandler(async (req, res) => {
      const outfit = await service.create(req.user.userId, req.body)
      res.status(201).json({ code: 0, message: 'ok', data: outfit })
    }),
    list: asyncHandler(async (req, res) => {
      const data = await service.list(req.user.userId, req.query)
      res.json({ code: 0, message: 'ok', data })
    }),
    get: asyncHandler(async (req, res) => {
      const outfit = await service.get(req.user.userId, Number(req.params.id))
      res.json({ code: 0, message: 'ok', data: outfit })
    }),
    update: asyncHandler(async (req, res) => {
      const outfit = await service.update(req.user.userId, Number(req.params.id), req.body)
      res.json({ code: 0, message: 'ok', data: outfit })
    }),
    remove: asyncHandler(async (req, res) => {
      const data = await service.remove(req.user.userId, Number(req.params.id))
      res.json({ code: 0, message: 'ok', data })
    })
  }
}
