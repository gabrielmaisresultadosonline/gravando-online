#!/usr/bin/env bash
# Restaura um backup do banco. Uso: sudo bash deploy/restore.sh /var/www/grave-ganhe/backups/db-AAAAMMDD-HHMMSS.dump
set -euo pipefail
BASE="${GG_BASE:-/var/www/grave-ganhe}"
FILE="${1:-}"
[ -f "$FILE" ] || { echo "Informe o arquivo .dump. Disponíveis:"; ls -1 "$BASE/backups"/db-*.dump 2>/dev/null; exit 1; }
set -a; . "$BASE/.env"; set +a
read -r -p "Isso substitui TODOS os dados atuais do banco pelo backup. Digite RESTAURAR para continuar: " OK
[ "$OK" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }
systemctl stop grave-ganhe
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" "$FILE"
systemctl start grave-ganhe
echo "Backup restaurado."
