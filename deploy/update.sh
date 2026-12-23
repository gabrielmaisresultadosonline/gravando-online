#!/usr/bin/env bash
# Atualiza o site com a última versão do repositório.
set -euo pipefail
BASE="${GG_BASE:-/var/www/grave-ganhe}"
APP="$BASE/app"
APP_USER="graveganhe"
NODE_DIR="$BASE/runtime/node"
[ "$(id -u)" -eq 0 ] || { echo "Execute como root: sudo bash deploy/update.sh"; exit 1; }
as_app() { sudo -u "$APP_USER" -H env PATH="$NODE_DIR/bin:/home/$APP_USER/.bun/bin:/usr/bin:/bin" "$@"; }
set -a; . "$BASE/.env"; set +a
GG_BASE="$BASE" bash "$APP/deploy/backup.sh"
cd "$APP"
# O repositório é privado: quem baixa é o root, com a chave de leitura configurada na instalação.
git -c safe.directory="$APP" -C "$APP" pull --ff-only
chown -R "$APP_USER:$APP_USER" "$APP"
as_app bun install --frozen-lockfile
as_app env NITRO_PRESET=node-server NODE_ENV=production bun run build
as_app env DATABASE_URL="$DATABASE_URL" node deploy/migrate.mjs
systemctl restart grave-ganhe
sleep 3
curl -fsS "http://127.0.0.1:$PORT/api/public/health" >/dev/null && echo "Atualização concluída." || { echo "O site não respondeu. Veja: journalctl -u grave-ganhe -n 80"; exit 1; }
