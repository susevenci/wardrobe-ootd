import multer from 'multer'
import { AppError } from './error.js'

// 内存暂存：不写系统临时目录，落盘由服务层负责（路径可控、测试友好）
const storage = multer.memoryStorage()

const imageFilter = (_req, file, cb) => {
  if (!file.mimetype.startsWith('image/')) {
    return cb(new AppError(400, '仅支持图片文件', 400))
  }
  cb(null, true)
}

export const uploadImage = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
}).single('image')
