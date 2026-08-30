#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
echo 'This removes the local SQLite database and logs. Workspace files are preserved.'
read -r -p 'Type RESET to continue: ' answer
[[ "$answer" == "RESET" ]] || { echo 'Cancelled.'; exit 0; }
rm -f data/studio.sqlite data/studio.sqlite-shm data/studio.sqlite-wal
rm -rf data/logs data/backups
mkdir -p data/logs data/backups
echo 'Local application data reset. Workspace preserved.'
