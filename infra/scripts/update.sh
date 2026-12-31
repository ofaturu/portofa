#!/bin/bash
set -euo pipefail

# Skrip update aman untuk /opt/ofaturu (tidak menyentuh volume/container proyek lain)
APP_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$APP_DIR"

echo "[1/5] Backup database sebelum update..."
if [ -x "$APP_DIR/infra/scripts/backup.sh" ]; then
  bash "$APP_DIR/infra/scripts/backup.sh"
fi

echo "[2/5] Tarik perubahan terbaru (jika memakai Git)..."
if [ -d "$APP_DIR/.git" ]; then
  git pull --ff-only
fi

echo "[3/5] Build ulang container yang berubah..."
docker compose up -d --build

echo "[4/5] Restart Nginx agar upstream & aset terbaru aktif..."
docker compose restart nginx

echo "[5/5] Verifikasi kesehatan layanan..."
sleep 3
curl -fsS http://127.0.0.1:${PORTOFA_HTTP_PORT:-8041}/api/v1/health
echo ""
echo "Update Portofa selesai."
