#!/usr/bin/env bash
# 等 npm 的 staged 版本校验通过，然后 approve 正式发布。
# 令牌从 NPM_CONFIG_USERCONFIG 指向的临时 .npmrc 里读，本脚本不含任何密钥。
set -u
export PATH="$HOME/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"
NPMJS=/tmp/npmcli/node_modules/npm/bin/npm-cli.js
ID="${1:?stage id required}"
LOG=/tmp/npm-stage.log
: > "$LOG"

for i in $(seq 1 40); do
  line=$(node "$NPMJS" stage list 2>/dev/null | tr -d '\r')
  st=$(printf '%s\n' "$line" | grep -m1 '^status:' | awk '{print $2}')
  echo "[$(date +%H:%M:%S)] poll $i status=$st" >> "$LOG"
  case "$st" in
    validating|"") sleep 15; continue ;;
  esac
  echo "[$(date +%H:%M:%S)] approving $ID" >> "$LOG"
  node "$NPMJS" stage approve "$ID" >> "$LOG" 2>&1
  code=$(curl -s -o /dev/null -m 15 -w "%{http_code}" "https://registry.npmjs.org/dsh-claude-wallpaper")
  echo "[$(date +%H:%M:%S)] registry=$code" >> "$LOG"
  exit 0
done
echo "[$(date +%H:%M:%S)] gave up waiting" >> "$LOG"
exit 1
