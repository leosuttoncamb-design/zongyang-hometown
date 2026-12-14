import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

/*
 * 构建标识：版本号 + 构建时间戳。
 *
 * 一是排障用 —— 线上出问题时能直接在控制台看出跑的是哪一版，不用靠猜哈希。
 * 二是保证每次构建的分包哈希都会变。这一点是被坑出来的：曾经因为 nginx 配置
 * 把 JS 的 Content-Type 发成了 application/octet-stream，而 /assets/ 又配了
 * max-age=31536000, immutable —— 错误的类型被 CDN 按一年缓存住了。
 * 源站改对之后，只有换一批新文件名才能让 CDN 重新回源。
 */
const BUILD_ID = `${pkg.version}+${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)}`;

export default defineConfig({
  plugins: [react()],
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  server: {
    host: true,
    port: Number(process.env.PORT) || 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})
