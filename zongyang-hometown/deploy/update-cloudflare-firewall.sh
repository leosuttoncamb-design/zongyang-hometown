#!/bin/bash
# 刷新「只允许 Cloudflare 访问 80 端口」的防火墙规则。
#
# 为什么需要定期跑：Cloudflare 的 IP 段偶尔会增删。段变了而规则没跟上，
# 轻则新段的流量被挡（部分地区访问不了），重则旧段被别人拿去用。
#
# 装到服务器上：
#   scp deploy/update-cloudflare-firewall.sh root@38.49.54.253:/root/
#   chmod +x /root/update-cloudflare-firewall.sh
#   # 每月 1 号凌晨 4 点刷新一次
#   (crontab -l 2>/dev/null; echo "0 4 1 * * /root/update-cloudflare-firewall.sh >> /var/log/cf-firewall.log 2>&1") | crontab -
#
# 设计说明：
#   · 只碰 80 端口这一条链，SSH(22)、s-ui(443/2095/2096) 完全不受影响 —— 不会把自己锁在外面
#   · 拉不到最新 IP 段就原样退出，绝不会把规则清空导致站点对外裸奔或全网被挡
#   · 用 REJECT 而不是 DROP：扫描者立刻收到拒绝，不会挂在那里耗连接

set -euo pipefail

CHAIN=CF-WEB
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "[$(date '+%F %T')] 开始刷新 Cloudflare 网段"

# 拉取官方列表，失败就保持现状
if ! curl -fsS --max-time 30 https://www.cloudflare.com/ips-v4 -o "$TMP/v4"; then
    echo "  拉取失败，保持现有规则不变"
    exit 1
fi

# 基本合理性校验：至少要有 5 个网段，且格式像 CIDR
COUNT=$(grep -cE '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/[0-9]+$' "$TMP/v4" || true)
if [ "$COUNT" -lt 5 ]; then
    echo "  拉到的内容不像正常的网段列表（只有 $COUNT 条），放弃更新"
    exit 1
fi
echo "  拿到 $COUNT 个网段"

# 重建链。先建临时链再整体替换，避免中途出现「规则半空」的窗口
iptables -N "${CHAIN}-NEW" 2>/dev/null || iptables -F "${CHAIN}-NEW"
iptables -A "${CHAIN}-NEW" -s 127.0.0.0/8 -j ACCEPT
while read -r net; do
    [ -n "$net" ] && iptables -A "${CHAIN}-NEW" -s "$net" -j ACCEPT
done < <(grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/[0-9]+$' "$TMP/v4")
iptables -A "${CHAIN}-NEW" -j REJECT --reject-with icmp-port-unreachable

# 切换：先让 INPUT 指向新链，再删旧链
iptables -I INPUT -p tcp --dport 80 -j "${CHAIN}-NEW"
iptables -D INPUT -p tcp --dport 80 -j "$CHAIN" 2>/dev/null || true
iptables -F "$CHAIN" 2>/dev/null || true
iptables -X "$CHAIN" 2>/dev/null || true
iptables -E "${CHAIN}-NEW" "$CHAIN"

netfilter-persistent save >/dev/null 2>&1
echo "  已更新并固化，当前 $(iptables -S "$CHAIN" | grep -c '^-A') 条规则"
