import fs from 'node:fs'
import path from 'node:path'
import { badRequest, forbidden, notFound } from '../middlewares/error.js'

const SLOTS = ['top', 'bottom', 'shoes', 'accessory']
const SEASONS = ['spring', 'summer', 'autumn', 'winter', 'all']
const OCCASIONS = ['casual', 'work', 'date', 'party', 'sport', 'all']
const LAYERS = ['base', 'regular', 'outer', 'na']

const validate = (data, image) => {
  if (!data.name) throw badRequest('缺少名称')
  if (!SLOTS.includes(data.slot)) throw badRequest('部位不合法')
  if (data.season && !SEASONS.includes(data.season)) throw badRequest('季节不合法')
  if (data.occasion && !OCCASIONS.includes(data.occasion)) throw badRequest('场合不合法')
  if (data.layer && !LAYERS.includes(data.layer)) throw badRequest('层级标签不合法')
  if (image === undefined && !data.image_url) throw badRequest('缺少图片')
}

// 默认落盘实现；测试可注入自定义 saveImage
const defaultSaveImage = (file) => {
  const ext = path.extname(file.originalname).toLowerCase() || '.png'
  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`
  const dir = path.resolve('uploads')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, filename), file.buffer)
  return `/uploads/${filename}`
}

export function createGarmentService(repo, saveImage = defaultSaveImage) {
  return {
    async create(userId, body, file) {
      const data = {
        name: body.name,
        slot: body.slot,
        color: body.color || '',
        season: body.season || 'all',
        occasion: body.occasion || 'all',
        layer: body.layer || 'na'
      }
      validate(data, file)
      const image_url = saveImage(file)
      return repo.createGarment({ user_id: userId, ...data, image_url })
    },

    async list(userId, query) {
      const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
      const pageSize = Math.min(50, Math.max(1, Number.parseInt(query.pageSize, 10) || 12))
      const { rows, total } = await repo.listGarments({
        userId,
        slot: query.slot,
        season: query.season,
        occasion: query.occasion,
        keyword: query.keyword,
        offset: (page - 1) * pageSize,
        limit: pageSize
      })
      return { list: rows, total, page, pageSize }
    },

    async get(userId, garmentId) {
      const g = await repo.findGarment(garmentId)
      if (!g) throw notFound('衣服不存在')
      if (g.user_id !== userId) throw forbidden()
      return g
    },

    async update(userId, garmentId, body, file) {
      const existing = await repo.findGarment(garmentId)
      if (!existing) throw notFound('衣服不存在')
      if (existing.user_id !== userId) throw forbidden()

      const patch = {}
      for (const key of ['name', 'slot', 'color', 'season', 'occasion', 'layer']) {
        if (body[key] !== undefined) patch[key] = body[key]
      }
      if (Object.keys(patch).length) validate({ ...existing, ...patch }, file ?? existing.image_url)
      if (file) patch.image_url = saveImage(file)
      return repo.updateGarment(garmentId, userId, patch)
    },

    async remove(userId, garmentId) {
      const existing = await repo.findGarment(garmentId)
      if (!existing) throw notFound('衣服不存在')
      if (existing.user_id !== userId) throw forbidden()
      const n = await repo.deleteGarment(garmentId, userId)
      if (!n) throw notFound('衣服不存在')
      return { id: garmentId }
    }
  }
}
