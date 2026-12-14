# Zongyang Hometown · 遇见枞阳

[中文](README.md) · [Android releases](https://github.com/leosuttoncamb-design/zongyang-hometown/releases) · [Version history](CHANGELOG.md) · [Contribute](CONTRIBUTING.md) · [Rights](RIGHTS.md)

How do people in Zongyang County, Anhui, pronounce the word for “frog”? This Chinese-language project pairs recordings made by the author with transcriptions, dictionary entries and maps of the places where the dialect is spoken.

## Listen to the dialect

The collection has **1,186 recordings in 55 categories**. The links open M4A files, which some browsers download. Numbers in the transcriptions indicate tone values.

| Listen | Meaning | Transcription |
| --- | --- | --- |
| [▶ 太阳](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/0000.m4a) | Sun | thɛ44øian0 |
| [▶ 青蛙](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/1105.m4a) | Frog | kha24pa31 |
| [▶ 筷子](https://raw.githubusercontent.com/leosuttoncamb-design/zongyang-hometown/main/zongyang-hometown/public/dialect-audio/1188.m4a) | Chopsticks | khuɛ44tsɿ0 |

![The pronunciation browser with playback controls for words about the sky and weather](docs/dialect.png)

Each [word](zongyang-hometown/src/data/dialectWords.js) points to a recording. The separate [dictionary](zongyang-hometown/src/data/dialectDict.js) contains 347 entries searchable by character, definition or pinyin without tone marks. Explore villages and towns on the map, or inspect the [seven historical layers](zongyang-hometown/public/data/historical).

## Run locally

Use Node.js 24 and npm. From the repository root, run the following commands for the web app.

```sh
cd zongyang-hometown
npm ci --ignore-scripts
npm run check:dialect
npm run dev -- --host 127.0.0.1
```

Open [pronunciation](http://127.0.0.1:3000/dialect/sound), the [dictionary](http://127.0.0.1:3000/dialect/char) or the [map](http://127.0.0.1:3000/map). Use the port printed by Vite if 3000 is busy.

Run `npm start` in a second terminal in the same directory for the API on port 3001. Email, OAuth and admin access require local settings. Use [.env.example](zongyang-hometown/.env.example) as a template and start the configured server with `node --env-file=.env server.js`. Keep secrets and user data out of Git.

## Build

- **Web** — Run `npm run build` in [zongyang-hometown](zongyang-hometown) to generate `dist/`.
- **Windows** — Run a full `npm ci` to install Electron, then `npm run dist:win`.
- **Android** — Build the web app first. Check the Windows SDK paths in [build.sh](zongyang-apk/webview-app/build.sh), configure `KEYSTORE`, `KEY_ALIAS` and `KS_PASS` locally, then run `bash build.sh` from the Android directory with Git Bash and a JDK.

## Contributions and rights

Please include the township and an example of local usage when [suggesting a correction](CONTRIBUTING.md). The [MIT License](LICENSE) covers only original software code the maintainer can license. Audio, maps, text, images, icons, datasets and third-party works are subject to [separate terms](RIGHTS.md).
