#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="${PIPER_VENV_DIR:-$ROOT_DIR/.tts-venv}"
VOICE_DIR="${PIPER_VOICE_DIR:-$ROOT_DIR/data/tts}"
VOICE="${PIPER_VOICE:-en_US-lessac-medium}"
HOST="${PIPER_HOST:-127.0.0.1}"
PORT="${PIPER_PORT:-5000}"

if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  echo "Piper is not installed. Run: bash scripts/install-piper.sh" >&2
  exit 1
fi

exec "$VENV_DIR/bin/python" -m piper.http_server \
  --host "$HOST" \
  --port "$PORT" \
  --model "$VOICE" \
  --data-dir "$VOICE_DIR" \
  --download-dir "$VOICE_DIR"
