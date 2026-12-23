#!/usr/bin/env bash
# Backup do banco, das configurações e dos arquivos enviados. Mantém os últimos 14 dias.
set -euo pipefail
BASE="${GG_BASE:-/var/www/grave-ganhe}"
set -a; . "$BASE/.env"; set +a
STAMP="$(date +%Y%m%d-%H%M%S)"
DEST="$BASE/backups"
mkdir -p "$DEST"
pg_dump --no-owner --format=custom "$DATABASE_URL" > "$DEST/db-$STAMP.dump"
tar -czf "$DEST/arquivos-$STAMP.tar.gz" -C "$BASE" .env uploads
# Vídeos originais: cópia incremental (os arquivos convertidos podem ser gerados de novo).
mkdir -p "$DEST/videos-originais"
( cd "$BASE/storage/videos" 2>/dev/null && find . -path '*/original/*' -type f -print0 | cpio -0pdmu --quiet "$DEST/videos-originais" ) || true
chmod 600 "$DEST"/db-*.dump "$DEST"/arquivos-*.tar.gz
find "$DEST" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'arquivos-*.tar.gz' \) -mtime +14 -delete
echo "[$(date '+%F %T')] backup concluído: db-$STAMP.dump"
