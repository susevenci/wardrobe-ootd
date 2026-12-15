import { recommend } from '../services/recommend.service.js'
import { badRequest } from '../middlewares/error.js'
import { asyncHandler } from '../middlewares/error.js'

export function createRecommendController(repo) {
  return {
    generate: asyncHandler(async (req, res) => {
      const { season = 'all', occasion = 'all', count = 3 } = req.body || {}
      if (!Number.isInteger(count) || count < 1 || count > 10) throw badRequest('count 需在 1-10 之间')
      const { rows } = await repo.listGarments({
        userId: req.user.userId,
        offset: 0,
        limit: 1000,
      })
      const outfits = recommend(rows, { season, occasion, count })
      res.json({ code: 0, message: 'ok', data: outfits })
    })
  }
}
