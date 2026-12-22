#!/bin/bash
set -euo pipefail

# Contoh pemakaian: ./infra/scripts/restore.sh /opt/portofa/backups/portofa_db_20261222.sql.gz /opt/portofa/backups/portofa_uploads_20261222.tar.gz
DB_BACKUP="${1:-}"
UPLOADS_BACKUP="${2:-}"
ENV_FILE="${ENV_FILE:-/opt/portofa/.env}"

if [ -z "$DB_BACKUP" ]; then
  echo "Pemakaian: $0 <path_sql_gz> [path_uploads_tar_gz]"
  exit 1
fi

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

echo "[1/2] Restore database dari ${DB_BACKUP}..."
gunzip -c "$DB_BACKUP" | docker exec -i portofa-mysql mysql -u root -p"${MYSQL_ROOT_PASSWORD}"

if [ -n "$UPLOADS_BACKUP" ] && [ -f "$UPLOADS_BACKUP" ]; then
  echo "[2/2] Restore volume uploads dari ${UPLOADS_BACKUP}..."
  docker run --rm \
    -v portofa_portofa_uploads:/target \
    -v "$(dirname "$UPLOADS_BACKUP"):/backup:ro" \
    alpine:3.20 \
    tar -xzf "/backup/$(basename "$UPLOADS_BACKUP")" -C /target
fi

echo "Restore selesai."
