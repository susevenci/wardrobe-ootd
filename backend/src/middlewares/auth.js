import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { unauthorized } from './error.js'
import { asyncHandler } from './error.js'

// 解析 Bearer Token，注入 req.user
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || ''
  const [scheme, token] = header.split(' ')
  if (scheme !== 'Bearer' || !token) throw unauthorized()
  try {
    const payload = jwt.verify(token, config.jwt.secret)
    req.user = { userId: payload.userId }
    next()
  } catch {
    throw unauthorized()
  }
})
