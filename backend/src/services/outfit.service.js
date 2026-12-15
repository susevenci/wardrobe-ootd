import { badRequest, forbidden, notFound } from '../middlewares/error.js'

const SLOTS = ['top', 'bottom', 'shoes', 'accessory']

// 把 outfit_items 行与衣服信息组装成前端需要的 item
function decorate(items, garments) {
  const byId = new Map(garments.map((g) => [g.id, g]))
  return items.map((it) => {
    const garment = byId.get(it.garment_id)
    return {
      id: it.id,
      garment_id: it.garment_id,
      slot: it.slot,
      sort_order: it.sort_order,
      name: garment?.name,
      image_url: garment?.image_url,
      color: garment?.color,
      layer: garment?.layer,
    }
  })
}

export function createOutfitService(repo) {
  const validateItems = async (userId, items) => {
    if (!Array.isArray(items)) throw badRequest('items 必须是数组')
    for (const it of items) {
      if (!SLOTS.includes(it.slot)) throw badRequest('部位不合法')
      if (!Number.isInteger(it.garmentId)) throw badRequest('garmentId 不合法')
      if (!Number.isInteger(it.sortOrder) || it.sortOrder < 0) throw badRequest('sortOrder 不合法')
      const garment = await repo.findGarment(it.garmentId)
      if (!garment) throw notFound('衣服不存在')
      if (garment.user_id !== userId) throw forbidden('不能搭配他人的衣服')
    }
  }

  const toRepoItems = (items) => items.map((it) => ({
    garment_id: it.garmentId,
    slot: it.slot,
    sort_order: it.sortOrder,
  }))

  const detail = async (outfit) => {
    const rows = await repo.listItems(outfit.id)
    const garments = await repo.findGarmentsByIds(rows.map((r) => r.garment_id))
    return { ...outfit, items: decorate(rows, garments) }
  }

  return {
    async create(userId, body) {
      if (!body.name) throw badRequest('缺少搭配名称')
      await validateItems(userId, body.items || [])
      const outfit = await repo.createOutfit({
        userId,
        name: body.name,
        season: body.season || 'all',
        occasion: body.occasion || 'all',
      })
      await repo.replaceItems(outfit.id, toRepoItems(body.items))
      return detail(outfit)
    },

    async list(userId, query) {
      const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
      const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 12))
      const { rows, total } = await repo.listOutfits({ userId, offset: (page - 1) * pageSize, limit: pageSize })
      const outfits = await Promise.all(rows.map((o) => detail(o)))
      return { list: outfits, total, page, pageSize }
    },

    async get(userId, outfitId) {
      const outfit = await repo.findOutfit(outfitId)
      if (!outfit) throw notFound('搭配不存在')
      if (outfit.user_id !== userId) throw forbidden()
      return detail(outfit)
    },

    async update(userId, outfitId, body) {
      const outfit = await repo.findOutfit(outfitId)
      if (!outfit) throw notFound('搭配不存在')
      if (outfit.user_id !== userId) throw forbidden()
      if (!body.name) throw badRequest('缺少搭配名称')
      await validateItems(userId, body.items || [])
      const patch = { name: body.name, season: body.season || 'all', occasion: body.occasion || 'all' }
      const updated = await repo.updateOutfit(outfitId, userId, patch)
      await repo.replaceItems(outfitId, toRepoItems(body.items))
      return detail(updated)
    },

    async remove(userId, outfitId) {
      const outfit = await repo.findOutfit(outfitId)
      if (!outfit) throw notFound('搭配不存在')
      if (outfit.user_id !== userId) throw forbidden()
      await repo.deleteOutfit(outfitId, userId)
      return { id: outfitId }
    }
  }
}
