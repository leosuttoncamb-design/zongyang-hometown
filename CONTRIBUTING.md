# 参与维护 · Contributing

## 方言和地名纠错

请先搜索[已有议题](https://github.com/leosuttoncamb-design/zongyang-hometown/issues)。新建议题时，一条议题尽量只讨论一个词或地名。

- 写清页面、分类、词条和文件名。例如「方言发音 → 天文气象 → 太阳 → 0000.m4a」。
- 描述听到的读音、预期读音或地名写法，注明乡镇、使用场景或可核查的出处。不同乡镇的读法可能并存。
- 请勿上传未获授权的录音、扫描件或带有个人隐私的材料。

## 修改代码

1. 从 `main` 创建分支。只提交与本次变更相关的文件，说明复现步骤和预期行为。
2. 修改方言词表时，保留现有录音文件名和词条之间的对应关系。新增录音前先确认录制者授权，并说明允许的使用范围。
3. 在 `zongyang-hometown/` 运行下列检查。单独运行第一条只需要 Node.js 24。

```sh
npm run check:dialect
npm ci --ignore-scripts
npm run build
```

4. 界面改动请附不含个人数据的截图。方言页可试搜“太阳”，播放录音，再到方言文字页搜索 `ou`。说明你实际验证了哪些平台。
5. 请勿提交密钥、签名文件、用户数据库、聊天记录或真实账号信息。新贡献需与[代码和内容权利说明](RIGHTS.md)相符。

## English

For corrections, include the entry, category, recording filename or map location, the suggested change and its source. A local variant may be valid alongside another pronunciation. Only share materials you have permission to contribute.

For code changes, branch from `main`, run the checks above inside `zongyang-hometown/`, and describe the behavior you tested. Omit credentials, private user data and signing files. See [code and content rights](RIGHTS.md).
