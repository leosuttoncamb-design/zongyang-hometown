import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AppErrorBoundary from './components/AppErrorBoundary'
import 'leaflet/dist/leaflet.css'
import './index.css'
import { isAndroidApp, isDesktopApp } from './utils/platform'
import { migrateLegacyHash } from './utils/router'
import { purgeLegacyStoredToken } from './utils/apiClient'

// 线上排障用：控制台能直接看出当前跑的是哪一版构建
console.info(`[遇见枞阳] build ${__BUILD_ID__}`)

// 老书签、老二维码里还是 #/scenery，渲染之前先原地换成 /scenery
migrateLegacyHash()

// 老版本把登录凭证抄了一份进 localStorage，升级上来的用户先把它清掉
purgeLegacyStoredToken()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
)

// 桌面版和安卓版的资源都已经在安装包里（安卓见 MainActivity.serveLocal），
// 再套一层 Service Worker 缓存没有收益，只会多一条「卡在旧版本」的出错路径。
// 只有真正在浏览器里访问时才注册。
if ('serviceWorker' in navigator && import.meta.env.PROD && !isDesktopApp() && !isAndroidApp()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service worker registration failed:', error)
    })
  })
}
