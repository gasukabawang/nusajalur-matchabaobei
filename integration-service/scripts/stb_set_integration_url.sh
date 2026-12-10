#!/usr/bin/env bash
# Dijalankan DI STB. Mengatur core-service agar memakai integration-service di CT 101,
# lalu membuat ulang container core-service saja (gateway & tunnel tidak disentuh).
# Pemakaian:
#   bash stb_set_integration_url.sh http://100.x.y.z:8100      # aktifkan mode remote
#   bash stb_set_integration_url.sh --local                     # rollback ke integrasi lama di core
set -euo pipefail

REPO="${REPO:-$HOME/nusajalur-matchabaobei}"
ENV_FILE="$REPO/backend/.env"
[ -f "$ENV_FILE" ] || { echo "Tidak menemukan $ENV_FILE" >&2; exit 1; }

set_var() {  # set_var KEY VALUE
  if grep -q "^$1=" "$ENV_FILE"; then
    sed -i "s|^$1=.*|$1=\"$2\"|" "$ENV_FILE"
  else
    echo "$1=\"$2\"" >> "$ENV_FILE"
  fi
}

if [ "${1:-}" = "--local" ]; then
  set_var INTEGRATION_MODE local
  echo "INTEGRATION_MODE=local (rollback)."
else
  URL="${1:?Beri URL integration-service, mis. http://100.x.y.z:8100}"
  URL="${URL%/}"
  if ! grep -q '^INTEGRATION_INTERNAL_KEY=".\+"' "$ENV_FILE"; then
    echo "INTEGRATION_INTERNAL_KEY di $ENV_FILE masih kosong; isi dulu (sama dengan INTERNAL_KEY di CT 101)." >&2
    exit 1
  fi
  set_var INTEGRATION_URL "$URL"
  set_var INTEGRATION_MODE remote
  echo "INTEGRATION_MODE=remote · INTEGRATION_URL=$URL"
fi

cd "$REPO/backend"
docker compose up -d core-service
sleep 3
echo "==> Cek dari dalam container core-service:"
docker compose exec -T core-service python - <<'PY'
import os, httpx
mode, url, key = os.getenv("INTEGRATION_MODE"), os.getenv("INTEGRATION_URL"), os.getenv("INTEGRATION_INTERNAL_KEY")
print("INTEGRATION_MODE =", mode)
if mode == "remote" and url:
    try:
        r = httpx.get(url + "/health", timeout=8)
        print("GET /health ->", r.status_code, r.text[:300])
        r = httpx.get(url + "/log", params={"limit": 1}, headers={"X-Internal-Key": key or ""}, timeout=8)
        print("GET /log (X-Internal-Key) ->", r.status_code)
    except Exception as e:
        print("GAGAL menghubungi integration-service:", type(e).__name__, e)
PY
