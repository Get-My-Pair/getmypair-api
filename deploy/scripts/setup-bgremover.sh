#!/usr/bin/env bash
# One-time setup of the rembg background-remover service on the EC2 box (Ubuntu 24.04).
#
#   bash ~/getmypair-api/deploy/scripts/setup-bgremover.sh
#   bash ~/getmypair-api/deploy/scripts/deploy.sh main      # starts it under PM2
#
# Creates bgremover/.venv, installs rembg, pre-downloads the model, and writes
# BG_REMOVER_URL / BG_REMOVER_KEY into server/.env (key is generated if empty).
# Run as the normal app user (ubuntu), not root — it calls sudo only for apt.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BG_DIR="${REPO_DIR}/bgremover"
ENV_FILE="${REPO_DIR}/server/.env"
MODEL="${BG_MODEL:-isnet-general-use}"

if [[ $EUID -eq 0 ]]; then
  echo "Run as the app user (e.g. ubuntu), not root." >&2
  exit 1
fi
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing ${ENV_FILE} — create it first (see DEPLOY_AWS.md step 7)." >&2
  exit 1
fi

echo "==> Python venv support"
sudo apt-get update -y
sudo apt-get install -y python3-venv python3-pip

echo "==> Virtualenv + rembg (several minutes on a small instance)"
python3 -m venv "${BG_DIR}/.venv"
"${BG_DIR}/.venv/bin/pip" install --upgrade pip
"${BG_DIR}/.venv/bin/pip" install --no-cache-dir -r "${BG_DIR}/requirements.txt"

echo "==> Downloading model: ${MODEL}"
mkdir -p "${BG_DIR}/models"
U2NET_HOME="${BG_DIR}/models" BG_MODEL="$MODEL" \
  "${BG_DIR}/.venv/bin/python" -c "import os; from rembg import new_session; new_session(os.environ['BG_MODEL'])"

# set_env KEY VALUE [only-if-empty]
set_env() {
  local key="$1" value="$2" only_if_empty="${3:-}"
  if grep -q "^${key}=" "$ENV_FILE"; then
    if [[ -n "$only_if_empty" ]] && [[ -n "$(grep "^${key}=" "$ENV_FILE" | head -1 | cut -d= -f2-)" ]]; then
      return
    fi
    sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
  else
    printf '\n%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  fi
}

echo "==> server/.env"
set_env BG_REMOVER_URL "http://127.0.0.1:8001"
set_env BG_REMOVER_KEY "$(openssl rand -hex 32)" only-if-empty
chmod 600 "$ENV_FILE"

cat <<EOF

rembg service installed.

Next:
  bash ${REPO_DIR}/deploy/scripts/deploy.sh main
  curl http://127.0.0.1:8001/health
EOF
