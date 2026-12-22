#!/bin/bash
set -euo pipefail

# Backup MySQL (3 database Portofa) dan volume portofa_uploads
BACKUP_DIR="${BACKUP_DIR:-/opt/portofa/backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
ENV_FILE="${ENV_FILE:-/opt/portofa/.env}"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

mkdir -p "$BACKUP_DIR"

echo "[1/2] Membackup database MySQL (portofa_auth, portofa_showcase, portofa_interaction)..."
docker exec portofa-mysql mysqldump \
  -u root \
  -p"${MYSQL_ROOT_PASSWORD}" \
  --single-transaction \
  --routines \
  --databases portofa_auth portofa_showcase portofa_interaction \
  | gzip > "${BACKUP_DIR}/portofa_db_${TIMESTAMP}.sql.gz"

echo "[2/2] Membackup volume portofa_uploads..."
docker run --rm \
  -v portofa_portofa_uploads:/source:ro \
  -v "${BACKUP_DIR}:/backup" \
  alpine:3.20 \
  tar -czf "/backup/portofa_uploads_${TIMESTAMP}.tar.gz" -C /source .

echo "Backup selesai:"
ls -lh "${BACKUP_DIR}/portofa_db_${TIMESTAMP}.sql.gz" "${BACKUP_DIR}/portofa_uploads_${TIMESTAMP}.tar.gz"
