import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // 单进程运行，避免 worker 写系统临时目录（受沙箱限制）
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    // 缓存放工作区内，不写系统 temp
    cacheDir: '.vitest-cache',
    include: ['tests/**/*.test.js']
  }
})
