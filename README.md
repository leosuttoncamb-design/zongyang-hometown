# 遇见枞阳

枞阳地方文化项目，包含乡音词典、地图、历史、风景、美食、非遗和社区功能。

## 项目目录

- `zongyang-hometown/` 包含 React 前端、Node.js 服务端和 Electron 桌面端。
- `zongyang-hometown/public/dialect-audio/` 保存 1,186 段方言录音。词条与文件的对应关系见 `src/data/dialectWords.js`。
- `zongyang-apk/webview-app/` 包含 Android WebView 客户端源码和打包脚本。
- `zongyang-icons-premium/` 保存图标原始素材和预览。

## 本地运行

使用 Node.js 24 和 npm。在仓库根目录执行以下命令。

```sh
cd zongyang-hometown
npm ci
npm run dev
```

前端默认使用 3000 端口。在另一个终端进入同一目录，执行 `npm start` 启动 API 服务，默认端口为 3001。

邮件、第三方登录和管理员功能需要额外配置。按 `.env.example` 提供的变量名在本机创建 `.env`，可用 `node --env-file=.env server.js` 加载配置。请保管好本地密钥和服务端数据。

## 构建

在主项目目录运行 `npm run build` 生成前端文件，在 Windows 上运行 `npm run dist:win` 打包桌面客户端。

Android 脚本使用 Windows、Git Bash、JDK 和 Android SDK。先生成前端文件，再根据本地工具路径检查 `build.sh` 中的 SDK、BT 和 ANDROID_JAR。设置签名环境变量 `KEYSTORE`、`KEY_ALIAS` 和 `KS_PASS`，在 `zongyang-apk/webview-app/` 执行 `bash build.sh`。

仓库不保存生产环境配置、签名密钥、用户数据、服务器备份、依赖目录或安装包。部署脚本保留服务器已有的 `.env` 文件。
