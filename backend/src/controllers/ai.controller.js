import { createAiService } from '../services/ai.service.js'
import { asyncHandler } from '../middlewares/error.js'

export function createAiController(repo, opts = {}) {
  const service = createAiService(repo, { fetchImpl: opts.aiFetch })
  const ok = (res, data) => res.json({ code: 0, message: 'ok', data })

  return {
    getSettings: asyncHandler(async (req, res) => {
      ok(res, await service.getSettings(req.user.userId))
    }),
    saveSettings: asyncHandler(async (req, res) => {
      ok(res, await service.saveSettings(req.user.userId, req.body))
    }),
    resetSettings: asyncHandler(async (req, res) => {
      ok(res, await service.resetSettings(req.user.userId))
    }),
    test: asyncHandler(async (req, res) => {
      ok(res, await service.testConnection(req.user.userId, req.body))
    }),
    recognize: asyncHandler(async (req, res) => {
      ok(res, await service.recognize(req.user.userId, req.file))
    })
  }
}