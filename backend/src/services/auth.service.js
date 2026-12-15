import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { badRequest, conflict, unauthorized } from '../middlewares/error.js'

const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email
})

export function createAuthService(repo) {
  return {
    async register({ username, email, password }) {
      if (!username || !email || !password) throw badRequest('缺少注册参数')
      if (await repo.findUserByUsername(username)) throw conflict('用户名已存在')
      if (await repo.findUserByEmail(email)) throw conflict('邮箱已存在')
      const password_hash = await bcrypt.hash(password, 10)
      const user = await repo.createUser({ username, email, password_hash })
      return publicUser(user)
    },

    async login({ account, password }) {
      if (!account || !password) throw badRequest('缺少登录参数')
      const user = await repo.findUserByAccount(account)
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        throw unauthorized('账号或密码错误')
      }
      const token = jwt.sign({ userId: user.id }, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn
      })
      return { token, user: publicUser(user) }
    },

    async me(userId) {
      const user = await repo.findUserById(userId)
      if (!user) throw unauthorized()
      return publicUser(user)
    }
  }
}
