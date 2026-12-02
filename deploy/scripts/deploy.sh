#!/usr/bin/env bash
# Pull latest code and reload the API with zero downtime.
#   bash ~/getmypair-api/deploy/scripts/deploy.sh [branch]     (default: main)
set -euo pipefail

BRANCH="${1:-main}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVER_DIR="${REPO_DIR}/server"
APP_NAME="getmypair-api"
HEALTH_URL="http://127.0.0.1:3000/health/ready"
BG_APP_NAME="getmypair-bgremover"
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

echo "==> Starting / reloading API (PM2)"
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 reload ecosystem.config.js --env production --update-env --only "$APP_NAME"
else
  pm2 start ecosystem.config.js --env production --only "$APP_NAME"
fi
pm2 save

echo "==> Health check"
api_ok=0
for _ in $(seq 1 30); do
  if curl -fsS "$HEALTH_URL" >/dev/null; then
    echo "    healthy: $(curl -fsS "$HEALTH_URL")"
    api_ok=1
    break
  fi
  sleep 2
done

if [[ $api_ok -ne 1 ]]; then
  echo "Health check failed. Recent logs:" >&2
  pm2 logs "$APP_NAME" --lines 60 --nostream >&2 || true
  exit 1
fi

# Background remover (optional). Started only AFTER the API is healthy: loading the model is
# CPU/RAM heavy and must never slow the API's startup. A failure here never fails the deploy.
if [[ -x "${REPO_DIR}/bgremover/.venv/bin/uvicorn" ]]; then
  echo "==> Starting / reloading background remover (PM2)"
  if pm2 describe "$BG_APP_NAME" >/dev/null 2>&1; then
    pm2 reload ecosystem.config.js --env production --update-env --only "$BG_APP_NAME" || true
  else
    pm2 start ecosystem.config.js --env production --only "$BG_APP_NAME" || true
  fi
  pm2 save

  bg_ok=0
  for _ in $(seq 1 45); do
    if curl -fsS "$BG_HEALTH_URL" >/dev/null 2>&1; then
      echo "    bgremover healthy: $(curl -fsS "$BG_HEALTH_URL")"
      bg_ok=1
      break
    fi
    sleep 2
  done
  if [[ $bg_ok -ne 1 ]]; then
    echo "    WARNING: bgremover did not become healthy; photos will keep their background." >&2
    pm2 logs "$BG_APP_NAME" --lines 30 --nostream >&2 || true
  fi
fi
exit 0
