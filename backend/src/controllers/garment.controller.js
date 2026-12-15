import { createGarmentService } from '../services/garment.service.js'
import { asyncHandler } from '../middlewares/error.js'

export function createGarmentController(repo, saveImage) {
  const service = createGarmentService(repo, saveImage)
  return {
    create: asyncHandler(async (req, res) => {
      const garment = await service.create(req.user.userId, req.body, req.file)
      res.status(201).json({ code: 0, message: 'ok', data: garment })
    }),
    list: asyncHandler(async (req, res) => {
      const data = await service.list(req.user.userId, req.query)
      res.json({ code: 0, message: 'ok', data })
    }),
    get: asyncHandler(async (req, res) => {
      const garment = await service.get(req.user.userId, Number(req.params.id))
      res.json({ code: 0, message: 'ok', data: garment })
    }),
    update: asyncHandler(async (req, res) => {
      const garment = await service.update(req.user.userId, Number(req.params.id), req.body, req.file)
      res.json({ code: 0, message: 'ok', data: garment })
    }),
    remove: asyncHandler(async (req, res) => {
      const data = await service.remove(req.user.userId, Number(req.params.id))
      res.json({ code: 0, message: 'ok', data })
    })
  }
}
