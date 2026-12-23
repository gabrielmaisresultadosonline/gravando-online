#!/usr/bin/env bash
# GRAVE & GANHE — instalador para Ubuntu 24 LTS.
# Tudo fica isolado em /var/www/grave-ganhe: Node próprio, banco próprio, porta própria,
# serviço próprio e bloco Nginx próprio. Nada de outros sites é alterado ou reiniciado.
set -euo pipefail

DOMAIN="${DOMAIN:-gravando.online}"
BASE="${GG_BASE:-/var/www/grave-ganhe}"
APP="$BASE/app"
APP_USER="graveganhe"
DB_NAME="grave_ganhe_db"
DB_USER="grave_ganhe_user"
ADMIN_EMAIL="${ADMIN_EMAIL:-mro@gmail.com}"
NODE_VERSION="22.14.0"
NODE_DIR="$BASE/runtime/node"

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mERRO: %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Execute como root: sudo bash deploy/install.sh"
[ -f "$APP/package.json" ] || die "Código não encontrado em $APP. Clone o repositório nessa pasta antes de instalar."

# Se outro servidor web (Apache, Caddy…) já usa a porta 80, instalar o Nginx poderia atrapalhar os sites atuais: paramos antes de mexer em qualquer coisa.
if ! command -v nginx >/dev/null && ss -ltn 2>/dev/null | awk '{print $4}' | grep -qE ':(80|443)$'; then
  die "Este servidor já tem outro programa atendendo nas portas 80/443 e não é o Nginx. Nada foi alterado. Envie o resultado de: ss -ltnp | grep -E ':(80|443) '"
fi
# Se já existe um site neste servidor usando o mesmo domínio, não sobrescrevemos.
if [ ! -f "/etc/nginx/sites-available/$DOMAIN" ] && [ -d /etc/nginx ] && grep -rlsE "server_name[^;]*[[:space:]]$DOMAIN([[:space:];])" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | grep -q .; then
  die "Já existe uma configuração do Nginx para $DOMAIN neste servidor. Nada foi alterado."
fi

say "Instalando somente os pacotes que ainda não existem"
export DEBIAN_FRONTEND=noninteractive
PKGS=()
command -v psql >/dev/null || PKGS+=(postgresql)
command -v nginx >/dev/null || PKGS+=(nginx)
command -v ffmpeg >/dev/null || PKGS+=(ffmpeg)
command -v certbot >/dev/null || PKGS+=(certbot python3-certbot-nginx)
command -v curl >/dev/null || PKGS+=(curl)
command -v unzip >/dev/null || PKGS+=(unzip)
command -v xz >/dev/null || PKGS+=(xz-utils)
command -v openssl >/dev/null || PKGS+=(openssl)
command -v cpio >/dev/null || PKGS+=(cpio)
command -v git >/dev/null || PKGS+=(git)
if [ "${#PKGS[@]}" -gt 0 ]; then apt-get update -y && apt-get install -y "${PKGS[@]}"; fi
systemctl is-active --quiet postgresql || systemctl start postgresql

say "Criando usuário e pastas exclusivas"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir "/home/$APP_USER" --shell /bin/bash "$APP_USER"
mkdir -p "$BASE"/{uploads,storage/videos,logs,backups,database,runtime}
chown -R "$APP_USER:$APP_USER" "$BASE"
chmod 750 "$BASE"

say "Instalando Node.js $NODE_VERSION só para este projeto"
if [ ! -x "$NODE_DIR/bin/node" ] || [ "$("$NODE_DIR/bin/node" -v)" != "v$NODE_VERSION" ]; then
  case "$(uname -m)" in x86_64) ARCH=x64 ;; aarch64) ARCH=arm64 ;; *) die "Arquitetura não suportada" ;; esac
  rm -rf "$NODE_DIR" && mkdir -p "$NODE_DIR"
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-linux-$ARCH.tar.xz" | tar -xJ --strip-components=1 -C "$NODE_DIR"
  chown -R "$APP_USER:$APP_USER" "$NODE_DIR"
fi
as_app() { sudo -u "$APP_USER" -H env PATH="$NODE_DIR/bin:/home/$APP_USER/.bun/bin:/usr/bin:/bin" "$@"; }
[ -x "$NODE_DIR/bin/pm2" ] || as_app npm install -g pm2 --silent
[ -x "/home/$APP_USER/.bun/bin/bun" ] || as_app bash -c "curl -fsSL https://bun.sh/install | bash" >/dev/null

say "Configurando o .env"
ENV_FILE="$BASE/.env"
if [ ! -f "$ENV_FILE" ]; then
  PORT=3310
  while ss -ltn | awk '{print $4}' | grep -q ":$PORT\$"; do PORT=$((PORT + 1)); done
  DB_PASS="$(openssl rand -hex 24)"
  sed -e "s|^PORT=.*|PORT=$PORT|" \
      -e "s|^APP_URL=.*|APP_URL=https://$DOMAIN|" \
      -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://$DB_USER:$DB_PASS@127.0.0.1:5432/$DB_NAME|" \
      -e "s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -hex 32)|" \
      -e "s|^STORAGE_DIR=.*|STORAGE_DIR=$BASE/storage|" \
      -e "s|^UPLOADS_DIR=.*|UPLOADS_DIR=$BASE/uploads|" \
      -e "s|^ADMIN_EMAIL=.*|ADMIN_EMAIL=$ADMIN_EMAIL|" \
      "$APP/.env.example" > "$ENV_FILE"
  chown "$APP_USER:$APP_USER" "$ENV_FILE" && chmod 600 "$ENV_FILE"
  NEW_ENV=1
else
  NEW_ENV=0
fi
set -a; . "$ENV_FILE"; set +a

say "Criando banco de dados e usuário exclusivos"
DB_PASS_NOW="$(printf '%s' "$DATABASE_URL" | sed -E 's|^postgresql://[^:]+:([^@]+)@.*$|\1|')"
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  sudo -u postgres psql -c "CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASS_NOW' NOSUPERUSER NOCREATEDB NOCREATEROLE"
elif [ "$NEW_ENV" = 1 ]; then
  sudo -u postgres psql -c "ALTER ROLE $DB_USER PASSWORD '$DB_PASS_NOW'"
fi
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1 || sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"

say "Instalando dependências e gerando a versão de produção"
chown -R "$APP_USER:$APP_USER" "$APP"
cd "$APP"
as_app git config --global --add safe.directory "$APP" || true
as_app bun install --frozen-lockfile
as_app env NITRO_PRESET=node-server NODE_ENV=production bun run build
[ -f "$APP/.output/server/index.mjs" ] || die "A construção não gerou o servidor."

say "Criando as tabelas"
as_app env DATABASE_URL="$DATABASE_URL" node deploy/migrate.mjs

if ! sudo -u postgres psql -d "$DB_NAME" -tAc "SELECT 1 FROM users WHERE role='admin' LIMIT 1" | grep -q 1; then
  say "Criando o administrador ($ADMIN_EMAIL)"
  if [ -z "${ADMIN_PASSWORD:-}" ]; then
    while :; do
      read -r -s -p "Senha inicial do administrador (mín. 8, com letras e números): " ADMIN_PASSWORD </dev/tty; echo
      read -r -s -p "Repita a senha: " P2 </dev/tty; echo
      [ "$ADMIN_PASSWORD" = "$P2" ] && [ "${#ADMIN_PASSWORD}" -ge 8 ] && break
      echo "As senhas não conferem ou são curtas. Tente de novo."
    done
  fi
  as_app env DATABASE_URL="$DATABASE_URL" ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" node deploy/create-admin.mjs
  unset ADMIN_PASSWORD P2
fi

say "Criando o serviço exclusivo (grave-ganhe)"
cat > /etc/systemd/system/grave-ganhe.service <<UNIT
[Unit]
Description=GRAVE & GANHE (site + conversor de vídeos, via PM2)
After=network.target postgresql.service

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP
Environment=PATH=$NODE_DIR/bin:/usr/bin:/bin
Environment=PM2_HOME=$BASE/.pm2
Environment=GG_BASE=$BASE
ExecStart=$NODE_DIR/bin/pm2-runtime start $APP/deploy/ecosystem.config.cjs
Restart=always
RestartSec=5
CPUQuota=250%
MemoryMax=2500M

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable grave-ganhe >/dev/null
systemctl restart grave-ganhe

say "Configurando o Nginx só para $DOMAIN"
NGX="/etc/nginx/sites-available/$DOMAIN"
if [ ! -f "$NGX" ]; then
  sed -e "s|__DOMAIN__|$DOMAIN|g" -e "s|__BASE__|$BASE|g" -e "s|__PORT__|$PORT|g" "$APP/deploy/nginx.conf.template" > "$NGX"
  ln -sf "$NGX" "/etc/nginx/sites-enabled/$DOMAIN"
fi
# O Nginx precisa ler os vídeos e arquivos enviados.
usermod -aG "$APP_USER" www-data
chmod 750 "$BASE/storage" "$BASE/uploads" "$BASE/app"
if nginx -t; then systemctl reload nginx; else rm -f "/etc/nginx/sites-enabled/$DOMAIN"; die "Configuração do Nginx inválida. O bloco do domínio foi desativado e nada mais foi alterado."; fi

say "Ativando o HTTPS"
SERVER_IP="$(curl -fsS https://api.ipify.org || true)"
DNS_IP="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}')"
if [ -n "$SERVER_IP" ] && [ "$SERVER_IP" = "$DNS_IP" ]; then
  CERT_DOMAINS=(-d "$DOMAIN")
  [ "$(getent ahostsv4 "www.$DOMAIN" | awk 'NR==1{print $1}')" = "$SERVER_IP" ] && CERT_DOMAINS+=(-d "www.$DOMAIN")
  certbot --nginx --non-interactive --agree-tos --redirect -m "$ADMIN_EMAIL" "${CERT_DOMAINS[@]}" || echo "AVISO: não foi possível emitir o certificado agora. Rode depois: certbot --nginx -d $DOMAIN"
else
  echo "AVISO: o domínio $DOMAIN ainda não aponta para este servidor ($SERVER_IP)."
  echo "Depois de apontar o DNS, rode: certbot --nginx --redirect -d $DOMAIN -d www.$DOMAIN"
fi

say "Agendando o backup diário (03:30)"
cat > /etc/cron.d/grave-ganhe-backup <<CRON
30 3 * * * root GG_BASE=$BASE bash $APP/deploy/backup.sh >> $BASE/logs/backup.log 2>&1
CRON

sleep 3
if curl -fsS "http://127.0.0.1:$PORT/api/public/health" >/dev/null; then
  say "Instalação concluída"
  echo "Site:          https://$DOMAIN"
  echo "Área do aluno: https://$DOMAIN/acesso"
  echo "Administração: https://$DOMAIN/admin  (e-mail: $ADMIN_EMAIL)"
  echo "Pasta:         $BASE   Porta interna: $PORT"
else
  die "O site não respondeu na porta $PORT. Veja: journalctl -u grave-ganhe -n 80 e $BASE/logs/"
fi
