# 遇见枞阳 · Zongyang Hometown

[English](README.en.md) · [安卓下载](https://github.com/leosuttoncamb-design/zongyang-hometown/releases) · [版本记录](CHANGELOG.md) · [参与纠错](CONTRIBUTING.md) · [代码与素材授权](RIGHTS.md)

在安徽枞阳，“青蛙”怎么念？“搛菜”的“搛”怎么写？从一个词出发，你可以听到本地人的读音，查看音标和用法，再沿着乡镇地图了解这片地方的历史、风景与生活。

## 先听三个词

项目作者为 **55 个分类、1,186 个词条**逐条录音。点词名可打开原始 M4A 文件，部分浏览器会直接下载。音标沿用词表标记，数字表示调值。

| 枞阳话录音 | 音标 | 分类 |
| --- | --- | --- |
| [▶ 太阳](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/0000.m4a) | thɛ44øian0 | 天文气象 |
| [▶ 青蛙](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/1105.m4a) | kha24pa31 | 飞禽走兽 |
| [▶ 筷子](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/1188.m4a) | khuɛ44tsɿ0 | 家什器物 |

![方言发音页，天文气象分类下可点喇叭听太阳、月亮和星星的读音](docs/dialect.png)

## 从读音查到文字

- **方言发音**按农事、饮食、天气等主题分类。可在[词表](zongyang-hometown/src/data/dialectWords.js)里查到每个读音对应的文件名。
- **方言文字**收录 [347 条字词释义](zongyang-hometown/src/data/dialectDict.js)，支持按汉字、拼音和释义检索。输入 `ou` 也能查带声调的拼音。
- **乡镇地图**提供乡镇和村庄查询，另有 [7 份历史地理图层](zongyang-hometown/public/data/historical)。人文、非遗和美食页面可与地图对照阅读。

## 本地运行

使用 Node.js 24 和 npm。克隆后，从仓库根目录执行以下命令。网页版可跳过 Electron 安装脚本。

```sh
cd zongyang-hometown
npm ci --ignore-scripts
npm run check:dialect
npm run dev -- --host 127.0.0.1
```

打开 [方言发音](http://127.0.0.1:3000/dialect/sound)、[方言文字](http://127.0.0.1:3000/dialect/char) 或 [乡镇地图](http://127.0.0.1:3000/map)。如端口被占用，以 Vite 输出为准。

在第二个终端进入同一目录，执行 `npm start` 启动本地 API，默认监听 `127.0.0.1:3001`。邮件、第三方登录和管理员功能需要另外配置。参考 [环境变量模板](zongyang-hometown/.env.example) 创建本机 `.env`，使用 `node --env-file=.env server.js` 启动。请勿提交凭据或用户数据。

## 项目结构与构建

| 目录 | 用途 |
| --- | --- |
| [zongyang-hometown](zongyang-hometown) | React、Vite、Leaflet 前端，Node.js 服务端和 Electron 桌面端 |
| [zongyang-apk/webview-app](zongyang-apk/webview-app) | 安卓 WebView 客户端、资源与打包脚本 |
| [zongyang-icons-premium](zongyang-icons-premium) | 图标素材与预览 |

- 网页端运行 `npm run build`，输出到 `dist/`。
- Windows 桌面端需要 Electron 二进制文件。请在主项目目录执行完整的 `npm ci`，再运行 `npm run dist:win`。
- 安卓端先构建网页。使用 Windows、Git Bash、JDK 和 Android SDK，核对 [build.sh](zongyang-apk/webview-app/build.sh) 的工具路径，设置本机签名变量 `KEYSTORE`、`KEY_ALIAS` 和 `KS_PASS`，在安卓项目目录执行 `bash build.sh`。

## 参与与授权

发现不同读音或地名写法？请附上乡镇和使用场景，参见[纠错与贡献指南](CONTRIBUTING.md)。

[MIT 许可证](LICENSE)仅适用于维护者有权授权的原创代码。录音、文字、照片、地图、图标、数据及第三方作品另按[权利说明](RIGHTS.md)处理。
