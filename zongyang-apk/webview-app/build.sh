#!/bin/bash
# 手工装配 APK —— 不用 Gradle，也不用 Android Studio。
# 这个应用只用系统自带的 API，没有任何第三方依赖，所以四步就够：
#   aapt2 打资源 → javac 编译 → d8 转 dex → zipalign + apksigner 签名
#
# 用法：./build.sh   产物在 out/zongyang-app.apk
set -e

APP="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK_ROOT:-$HOME/.android-sdk-min}"
BT="$SDK/bt/android-14"
ANDROID_JAR="$SDK/pf/android-34-ext12/android.jar"
: "${KEYSTORE:?Set KEYSTORE}"
: "${KS_PASS:?Set KS_PASS}"
: "${KEY_ALIAS:?Set KEY_ALIAS}"
export KS_PASS
DIST="$APP/../../zongyang-hometown/dist"

cd "$APP"
rm -rf out assets && mkdir -p out/compiled out/classes out/gen

echo "[0/4] 打包网站资源"
# 不打包的话这个应用就只是个「只能打开一个网址的浏览器」，断网什么都没有。
# 打进来之后 MainActivity 的 shouldInterceptRequest 会把站内静态请求接到本地，
# 只有 /api 和 /downloads 走网络 —— 和桌面版 electron/local-server.cjs 同一套思路。
#
# downloads/ 必须排除：那里面是 APK 和 exe 安装包本身，打进去会套娃。
if [ ! -d "$DIST" ]; then
  echo "  找不到 $DIST —— 先在 zongyang-hometown 里跑 npm run build"
  exit 1
fi
mkdir -p assets/www
cp -r "$DIST/." assets/www/
rm -rf assets/www/downloads
echo "  打包资源 $(du -sh assets/www | cut -f1)，共 $(find assets/www -type f | wc -l) 个文件"

echo "[1/4] 编译资源"
"$BT/aapt2.exe" compile --dir res -o out/compiled/res.zip

echo "[2/4] 链接资源 + 清单"
# --java 让 aapt2 顺手生成 R.java —— 通知的小图标要在代码里按
# R.drawable.ic_notification 引用，没有它 javac 会说「程序包 R 不存在」
"$BT/aapt2.exe" link \
  -o out/base.apk \
  -I "$ANDROID_JAR" \
  --java out/gen \
  --manifest AndroidManifest.xml \
  --min-sdk-version 21 \
  --target-sdk-version 34 \
  out/compiled/res.zip

echo "[3/4] 编译 Java 并转成 dex"
javac -source 8 -target 8 -nowarn \
  -bootclasspath "$ANDROID_JAR" \
  -d out/classes \
  $(find java out/gen -name '*.java')
"$BT/d8.bat" --min-api 21 --lib "$ANDROID_JAR" --output out \
  $(find out/classes -name '*.class')

echo "[4/4] 打包 + 对齐 + 签名"
cd out
"$BT/aapt2.exe" version >/dev/null   # 确认工具可用
# classes.dex 必须放在 APK 根目录
powershell.exe -NoProfile -Command "Add-Type -A System.IO.Compression.FileSystem; \
  \$z=[System.IO.Compression.ZipFile]::Open('base.apk','Update'); \
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(\$z,'classes.dex','classes.dex') | Out-Null; \
  \$z.Dispose()"

# 把网站资源塞进 APK。用 PowerShell 直接写 zip 条目，路径分隔符自己控制 ——
# aapt2 的 -A 在 Windows 上会写成 assets/www\\index.html 这种反斜杠路径，
# 而安卓 AssetManager.open("www/index.html") 找不到它。
echo "      塞入网站资源…"
powershell.exe -NoProfile -Command "\$ErrorActionPreference='Stop'; \
  Add-Type -A System.IO.Compression.FileSystem; \
  \$root = Resolve-Path '../assets'; \
  \$z = [System.IO.Compression.ZipFile]::Open('base.apk','Update'); \
  Get-ChildItem -Path \$root -Recurse -File | ForEach-Object { \
    \$rel = \$_.FullName.Substring(\$root.Path.Length + 1) -replace '\\\\','/'; \
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(\$z, \$_.FullName, ('assets/' + \$rel)) | Out-Null; \
  }; \
  \$z.Dispose()"
"$BT/zipalign.exe" -f -p 4 base.apk aligned.apk
"$BT/apksigner.bat" sign \
  --ks "$KEYSTORE" --ks-pass env:KS_PASS \
  --ks-key-alias "$KEY_ALIAS" --key-pass env:KS_PASS \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out zongyang-app.apk aligned.apk

echo
echo "== 完成 =="
ls -lh zongyang-app.apk
"$BT/apksigner.bat" verify --print-certs zongyang-app.apk | head -5
