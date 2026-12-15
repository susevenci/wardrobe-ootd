export class AppError extends Error {
  constructor(status, message, code = status) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const badRequest = (msg) => new AppError(400, msg, 400)
export const unauthorized = (msg = '未登录或凭证无效') => new AppError(401, msg, 401)
export const forbidden = (msg = '无权访问该资源') => new AppError(403, msg, 403)
export const notFound = (msg = '资源不存在') => new AppError(404, msg, 404)
export const conflict = (msg = '资源冲突') => new AppError(409, msg, 409)

// 统一错误处理：放所有路由之后
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ code: err.code, message: err.message })
  }
  if (err && err.name === 'MulterError') {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? '图片过大（上限 5MB）' : '文件上传失败'
    return res.status(400).json({ code: 400, message: msg })
  }
  console.error('[error]', err)
  return res.status(500).json({ code: 500, message: '服务端错误' })
}

// 包裹异步路由，捕获 Promise 异常交给 errorHandler
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next)
}
