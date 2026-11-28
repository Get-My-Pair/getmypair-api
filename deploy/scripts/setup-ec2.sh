#!/usr/bin/env bash
# One-time EC2 bootstrap for GetMyPair API (Ubuntu 24.04 LTS).
#
#   git clone https://github.com/Get-My-Pair/getmypair-api.git ~/getmypair-api
#   sudo bash ~/getmypair-api/deploy/scripts/setup-ec2.sh api.getmypair.com
#
# Installs Node.js 24 LTS, PM2, Nginx and Certbot, adds swap, and configures the Nginx site.
set -euo pipefail

DOMAIN="${1:?Usage: sudo bash setup-ec2.sh <api-domain>}"
APP_USER="${SUDO_USER:-ubuntu}"
APP_HOME="$(getent passwd "$APP_USER" | cut -d: -f6)"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo." >&2
  exit 1
fi

echo "==> System packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git nginx ca-certificates gnupg

echo "==> Node.js 24 LTS"
if ! command -v node >/dev/null || [[ "$(node -v)" != v24* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
node -v
npm -v

echo "==> PM2"
npm install -g pm2@latest

echo "==> Swap (2 GB) — protects small instances from OOM during npm ci / image processing"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Certbot"
if ! command -v certbot >/dev/null; then
  snap install core
  snap install --classic certbot
  ln -sf /snap/bin/certbot /usr/bin/certbot
fi

echo "==> Nginx site for ${DOMAIN}"
sed "s/__DOMAIN__/${DOMAIN}/g" "${REPO_DIR}/deploy/nginx/getmypair-api.conf" \
  > /etc/nginx/sites-available/getmypair-api
ln -sf /etc/nginx/sites-available/getmypair-api /etc/nginx/sites-enabled/getmypair-api
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl reload nginx

echo "==> PM2 boot service for ${APP_USER}"
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "$APP_HOME" >/dev/null
sudo -u "$APP_USER" -H bash -lc 'pm2 install pm2-logrotate >/dev/null 2>&1 || true
  pm2 set pm2-logrotate:max_size 20M
  pm2 set pm2-logrotate:retain 10
  pm2 set pm2-logrotate:compress true'

mkdir -p "${REPO_DIR}/server/logs"
chown -R "$APP_USER":"$APP_USER" "$REPO_DIR"

cat <<EOF

Setup complete.

Next:
  1. Create ${REPO_DIR}/server/.env   (see server/.env.example)
  2. bash ${REPO_DIR}/deploy/scripts/deploy.sh main
  3. Point DNS for ${DOMAIN} to this server's Elastic IP, then:
     sudo certbot --nginx -d ${DOMAIN} --redirect -m you@getmypair.com --agree-tos -n
EOF
