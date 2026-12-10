#!/usr/bin/env bash
# Jalur cadangan bila Tailscale tidak bisa: Cloudflare Quick Tunnel (trycloudflare.com)
# dari CT 101 ke integration-service :8100.
# - TIDAK memakai token/tunnel milik STB (Quick Tunnel tidak butuh akun maupun token).
# - URL berubah setiap kali tunnel dijalankan ulang; perbarui INTEGRATION_URL di STB.
# Pemakaian:  bash quick_tunnel.sh start|stop|url
set -euo pipefail

PORT="${INTEGRATION_PORT:-8100}"
DIR="${HOME}/.nusajalur-quicktunnel"
LOG="$DIR/cloudflared.log"
PID="$DIR/cloudflared.pid"
mkdir -p "$DIR"

install_cloudflared() {
  command -v cloudflared >/dev/null 2>&1 && return
  echo "==> Memasang cloudflared..."
  ARCH="$(dpkg --print-architecture)"   # amd64 / arm64
  TMP="$(mktemp -d)"
  curl -fsSL -o "$TMP/cloudflared.deb" \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb"
  sudo dpkg -i "$TMP/cloudflared.deb"
  rm -rf "$TMP"
}

current_url() {
  grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" 2>/dev/null | tail -n1
}

stop_tunnel() {
  if [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; then
    kill "$(cat "$PID")" && echo "Quick Tunnel dihentikan."
  fi
  rm -f "$PID"
}

case "${1:-start}" in
  start)
    install_cloudflared
    stop_tunnel
    : > "$LOG"
    # Tanpa config.yml & tanpa token: aman, tidak bentrok dengan tunnel STB.
    nohup cloudflared tunnel --no-autoupdate --config /dev/null --url "http://127.0.0.1:${PORT}" >"$LOG" 2>&1 &
    echo $! > "$PID"
    for _ in $(seq 1 30); do
      URL="$(current_url || true)"
      [ -n "$URL" ] && break
      sleep 1
    done
    if [ -z "${URL:-}" ]; then
      echo "Gagal mendapatkan URL. Cek log: $LOG" >&2; exit 1
    fi
    echo "Quick Tunnel aktif: $URL"
    echo
    echo "Di STB jalankan:"
    echo "  bash ~/nusajalur-matchabaobei/integration-service/scripts/stb_set_integration_url.sh $URL"
    ;;
  stop) stop_tunnel ;;
  url)  current_url || echo "Belum ada URL (tunnel belum jalan)." ;;
  *) echo "Pemakaian: $0 start|stop|url" >&2; exit 1 ;;
esac
