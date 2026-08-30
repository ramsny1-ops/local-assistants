#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="${PIPER_VENV_DIR:-$ROOT_DIR/.tts-venv}"
VOICE_DIR="${PIPER_VOICE_DIR:-$ROOT_DIR/data/tts}"
VOICE="${PIPER_VOICE:-en_US-lessac-medium}"

command -v python3 >/dev/null 2>&1 || { echo "python3 is required" >&2; exit 1; }

python3 -m venv "$VENV_DIR"
"$VENV_DIR/bin/python" -m pip install --upgrade pip
"$VENV_DIR/bin/python" -m pip install "piper-tts[http]"
mkdir -p "$VOICE_DIR"
"$VENV_DIR/bin/python" -m piper.download_voices --download-dir "$VOICE_DIR" "$VOICE"

cat <<MSG

Piper installed successfully.
Voice: $VOICE
Voice directory: $VOICE_DIR

Start local TTS with:
  bash scripts/start-piper.sh

Check it with:
  bash scripts/check-tts.sh
MSG
