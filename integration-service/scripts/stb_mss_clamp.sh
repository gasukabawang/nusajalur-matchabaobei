#!/usr/bin/env bash
# Dijalankan DI STB, sekali saja: sudo bash stb_mss_clamp.sh
#
# Masalah: Tailscale memakai MTU 1280, jaringan Docker 1500. Container core-service mengumumkan
# MSS 1460 ke CT 101, sehingga jawaban besar dari integration-service (mis. /v1/places, ±2,6 KB)
# tidak pernah sampai (ReadTimeout), sedangkan jawaban kecil (/health) lolos. Dari host STB normal.
#
# Perbaikan: paket SYN dari container yang keluar lewat tailscale0 diberi MSS sesuai MTU jalur
# (TCPMSS --clamp-mss-to-pmtu). Hanya menyentuh trafik ke Tailscale; aplikasi, gateway, dan
# cloudflared tidak terpengaruh. Dipasang sebagai service systemd agar bertahan setelah reboot.
#
# Hapus lagi:  sudo systemctl disable --now tailscale-mss-clamp && sudo rm /etc/systemd/system/tailscale-mss-clamp.service
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Jalankan dengan sudo: sudo bash $0" >&2
  exit 1
fi

RULE="FORWARD -o tailscale0 -p tcp -m tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu"

cat > /etc/systemd/system/tailscale-mss-clamp.service <<EOF
[Unit]
Description=Clamp TCP MSS for Docker traffic going out through Tailscale
After=network-online.target tailscaled.service docker.service
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'iptables -t mangle -C $RULE 2>/dev/null || iptables -t mangle -A $RULE'
ExecStop=/bin/sh -c 'iptables -t mangle -D $RULE 2>/dev/null || true'

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now tailscale-mss-clamp.service
echo "Aturan aktif:"
iptables -t mangle -S FORWARD | grep TCPMSS
