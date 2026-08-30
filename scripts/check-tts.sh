#!/usr/bin/env bash
set -euo pipefail
PIPER_URL="${PIPER_URL:-http://127.0.0.1:5000}"
printf 'Checking Piper at %s ...\n' "$PIPER_URL"
curl --fail --silent --show-error --max-time 4 "$PIPER_URL/info"
printf '\nPiper TTS is ready.\n'
