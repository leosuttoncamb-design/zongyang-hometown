# 版本记录 · Version history

## 2026-12-14 · GitHub 首次公开发布

- 公开网页端、服务端、Electron 桌面端和 Android 客户端源码，补充中英文使用指南、录音示例和内容权利说明。
- 增加 `npm run check:dialect`。检查分类、词条、音标、录音文件的一一对应关系及 M4A 基本结构。初次核对覆盖 55 个分类、1,186 个词条与 347 条方言字释义。
- 同步主项目锁文件中的应用版本号至 1.0.9，依赖版本未变。
- GitHub 提供 [Android 3.2.1](https://github.com/leosuttoncamb-design/zongyang-hometown/releases/tag/android-v3.2.1) 原有构建。该安装包早于本次文档与检查脚本更新。

## 2026-08-28 · 客户端版本

依据[应用内更新清单](zongyang-hometown/public/downloads/latest.json)和客户端元数据整理。

| 平台 | 版本 | 可核实的变更或状态 |
| --- | --- | --- |
| Android | 3.2.1 · versionCode 20 | 更新清单记录新增桌面图标消息角标。安装包内含 1,186 段方言录音。 |
| Windows | 1.0.9 | [应用配置](zongyang-hometown/package.json)与原安装包版本一致。该安装包无数字签名，本次仅提供构建说明。 |

## 早期 Android 构建

以下版本号来自存档 APK 的 AndroidManifest。版本顺序按 versionCode 排列，未推断各版本的发布日期和功能变更。

| versionCode | versionName |
| --- | --- |
| 4–5 | 2.0.2、2.0.3 |
| 6–8 | 2.1.0、2.1.1、2.1.2 |
| 9–12 | 2.2.0、2.3.0、2.3.1、2.4.0 |
| 13 | 3.0.0 |
| 15–18 | 3.1.0、3.1.1、3.1.2、3.1.3 |
| 19–20 | 3.2.0、3.2.1 |

## English

The first GitHub publication documents an existing application. The Android 3.2.1 archive was built before the repository documentation and audio checks were added. Its update notes mention launcher notification badges. The table lists version identifiers read from archived packages. The unsigned Windows installer is omitted.
