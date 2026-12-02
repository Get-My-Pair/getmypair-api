#!/usr/bin/env bash
# Pull latest code and reload the API with zero downtime.
#   bash ~/getmypair-api/deploy/scripts/deploy.sh [branch]     (default: main)
set -euo pipefail

BRANCH="${1:-main}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVER_DIR="${REPO_DIR}/server"
APP_NAME="getmypair-api"
HEALTH_URL="http://127.0.0.1:3000/health/ready"
BG_HEALTH_URL="http://127.0.0.1:8001/health"

cd "$REPO_DIR"

if [[ ! -f "${SERVER_DIR}/.env" ]]; then
  echo "Missing ${SERVER_DIR}/.env — create it from server/.env.example first." >&2
  exit 1
fi

echo "==> Updating code (${BRANCH})"
git fetch --prune origin
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
echo "    $(git log -1 --pretty='%h %s')"

echo "==> Installing production dependencies"
cd "$SERVER_DIR"
npm ci --omit=dev --no-audit --no-fund
mkdir -p logs

echo "==> Starting / reloading PM2"
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 reload ecosystem.config.js --env production --update-env
else
  pm2 start ecosystem.config.js --env production
fi
pm2 save

echo "==> Health check"
for _ in $(seq 1 20); do
  if curl -fsS "$HEALTH_URL" >/dev/null; then
    echo "    healthy: $(curl -fsS "$HEALTH_URL")"
    # Background remover (optional): loads the model, so give it up to ~60s. Never fails the deploy.
    if pm2 describe getmypair-bgremover >/dev/null 2>&1; then
      for _ in $(seq 1 30); do
        if curl -fsS "$BG_HEALTH_URL" >/dev/null 2>&1; then
          echo "    bgremover healthy: $(curl -fsS "$BG_HEALTH_URL")"
          exit 0
        fi
        sleep 2
      done
      echo "    WARNING: bgremover did not become healthy; photos will keep their background." >&2
      pm2 logs getmypair-bgremover --lines 30 --nostream >&2 || true
    fi
    exit 0
  fi
  sleep 2
done

echo "Health check failed. Recent logs:" >&2
pm2 logs "$APP_NAME" --lines 60 --nostream >&2 || true
exit 1
