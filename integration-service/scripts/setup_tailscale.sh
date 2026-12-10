#!/usr/bin/env bash
# Pasang & sambungkan Tailscale. Dipakai di CT 101 (Proxmox LXC) dan di STB.
# Pemakaian:  sudo bash setup_tailscale.sh [hostname]
#   contoh CT 101:  sudo bash setup_tailscale.sh nusajalur-ct101
#   contoh STB   :  sudo bash setup_tailscale.sh nusajalur-stb
# Tidak menyentuh Docker, replika standby, maupun cloudflared.
set -euo pipefail

HOSTNAME_TS="${1:-$(hostname)}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Jalankan dengan sudo: sudo bash $0 $HOSTNAME_TS" >&2
  exit 1
fi

if ! command -v tailscale >/dev/null 2>&1; then
  echo "==> Memasang Tailscale..."
  curl -fsSL https://tailscale.com/install.sh | sh
fi

if [ -c /dev/net/tun ]; then
  echo "==> /dev/net/tun tersedia: mode kernel TUN."
  MODE="tun"
else
  echo "==> /dev/net/tun TIDAK tersedia (LXC tanpa TUN): mode userspace-networking."
  echo "    Koneksi MASUK ke port lokal (mis. 8100) tetap bisa; minta pemilik Proxmox"
  echo "    mengaktifkan TUN bila ingin mode kernel (lihat README.txt bagian TUN)."
  MODE="userspace"
  DEF=/etc/default/tailscaled
  touch "$DEF"
  if grep -q '^FLAGS=' "$DEF"; then
    sed -i 's|^FLAGS=.*|FLAGS="--tun=userspace-networking"|' "$DEF"
  else
    echo 'FLAGS="--tun=userspace-networking"' >> "$DEF"
  fi
fi

systemctl enable tailscaled >/dev/null 2>&1 || true
systemctl restart tailscaled

echo "==> Login Tailscale (buka link yang muncul di browser, pakai akun tailnet yang SAMA untuk STB & CT)."
tailscale up --hostname="$HOSTNAME_TS" --accept-dns=false

IP4="$(tailscale ip -4 | head -n1)"
echo
echo "Selesai. Mode: $MODE · Hostname: $HOSTNAME_TS · IP Tailscale: $IP4"
echo "Di CT 101, nilai untuk STB backend/.env:  INTEGRATION_URL=\"http://$IP4:8100\""
