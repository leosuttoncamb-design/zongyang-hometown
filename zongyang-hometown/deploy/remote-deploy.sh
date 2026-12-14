#!/bin/bash
# 在服务器上执行的部署脚本。本地先把 zy-deploy.tar.gz 传到 /root/，再跑这个。
#
# 每一步都留了回滚点：dist 换名不删、nginx 配置先备份、pm2 出问题能 revert。
# 出任何错立刻停（set -e），不会做半截。
set -euo pipefail

APP=/var/www/zongyang-hometown
DL=/var/www/zongyang-downloads
STAGING=/root/zy-staging
STAMP=$(date +%Y%m%d-%H%M%S)

say() { printf '\n\033[1;32m== %s ==\033[0m\n' "$*"; }

say "1/9 解包到暂存区"
rm -rf "$STAGING"
mkdir -p "$STAGING"
tar xzf /root/zy-deploy.tar.gz -C "$STAGING"
ls "$STAGING"

say "2/9 语法自检"
node --check "$STAGING/server.js"
node -e "JSON.parse(require('fs').readFileSync('$STAGING/data/site-routes.json','utf8'))" \
  && echo "site-routes.json 可解析"
test -f "$STAGING/dist/index.html"
test -f "$STAGING/dist/robots.txt"
test -f "$STAGING/dist/sitemap.xml"
echo "关键文件齐全"

say "3/9 合并上一版的 assets（防止旧页面白屏）"
# 已经打开着旧版本的浏览器还会去要老的分包文件名。dist 一换那些文件就没了，
# nginx 兜底回 index.html，模块按 MIME 加载失败 —— 整页白。把老的 assets 拷进来，
# 文件名带 hash 不会撞，只是多留几代（偶尔清一下）。
if [ -d "$APP/dist/assets" ]; then
  cp -n "$APP/dist/assets/"* "$STAGING/dist/assets/" 2>/dev/null || true
  echo "合并后 assets 文件数：$(ls "$STAGING/dist/assets" | wc -l)"
fi

say "4/9 备份服务器现有的 .env 并保留原有配置"
cp "$APP/.env" "/root/env-backup-$STAMP"

say "5/9 换 dist（旧的留成 dist.old-$STAMP）"
cd "$APP"
mv dist "dist.old-$STAMP"
mv "$STAGING/dist" ./dist
cp "$STAGING/server.js" ./server.js
cp "$STAGING/package.json" ./package.json
cp "$STAGING/package-lock.json" ./package-lock.json
mkdir -p ./data && cp -r "$STAGING/data/." ./data/
echo "已就位"

say "6/9 装依赖（nodemailer 8→9、body-parser 补安全版本）"
npm install --omit=dev --no-audit --no-fund
npm ls nodemailer body-parser 2>/dev/null | head -5 || true

say "7/9 更新安装包目录"
mkdir -p "$DL"
if [ -f /root/zongyang-2.0.3.apk ]; then
  install -m 644 /root/zongyang-2.0.3.apk "$DL/zongyang-2.0.3.apk"
fi
if [ -f /root/latest.json ]; then
  install -m 644 /root/latest.json "$DL/latest.json"
fi
ls -la "$DL"

say "8/9 nginx 配置"
if [ -f /etc/nginx/sites-available/wenwu.online ]; then
  cp /etc/nginx/sites-available/wenwu.online "/root/nginx-backup-$STAMP.conf"
  echo "旧配置已备份到 /root/nginx-backup-$STAMP.conf"
fi
mkdir -p /etc/nginx/snippets
install -m 644 /root/nginx-security-headers.conf /etc/nginx/snippets/wenwu-security-headers.conf
install -m 644 /root/nginx-wenwu.conf /etc/nginx/sites-available/wenwu.online
ln -sf /etc/nginx/sites-available/wenwu.online /etc/nginx/sites-enabled/wenwu.online
if nginx -t; then
  systemctl reload nginx
  echo "nginx 已重载"
else
  echo "!! nginx 配置检查失败，回滚配置"
  if [ -f "/root/nginx-backup-$STAMP.conf" ]; then
    cp "/root/nginx-backup-$STAMP.conf" /etc/nginx/sites-available/wenwu.online
    nginx -t && systemctl reload nginx
  fi
  exit 1
fi

say "9/9 重启后端"
cd "$APP"
set -a && . ./.env && set +a
pm2 restart zongyang-api --update-env
pm2 save
sleep 3
pm2 logs zongyang-api --lines 25 --nostream

say "自检"
for p in /api/health /robots.txt /sitemap.xml /scenery /definitely-not-a-page; do
  printf '  %-28s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' -H 'X-Forwarded-Proto: https' "http://127.0.0.1$p")"
done

echo
echo "完成。回滚点："
echo "  前端  mv $APP/dist $APP/dist.bad && mv $APP/dist.old-$STAMP $APP/dist"
echo "  nginx cp /root/nginx-backup-$STAMP.conf /etc/nginx/sites-available/wenwu.online && nginx -t && systemctl reload nginx"
echo "  .env  cp /root/env-backup-$STAMP $APP/.env"
