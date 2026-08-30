#!/usr/bin/env bash
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
status=0
check_cmd() {
  local name="$1"
  if command -v "$name" >/dev/null 2>&1; then printf '[OK]   %-12s %s\n' "$name" "$($name --version 2>/dev/null | head -n 1)"; else printf '[MISS] %-12s not found\n' "$name"; [[ "$name" == "bun" ]] && status=1; fi
}
printf 'Awesome Local AI Studio doctor\n\n'
check_cmd bun
check_cmd git
check_cmd ollama
check_cmd curl
printf '\nDirectories\n'
for dir in data workspace data/logs data/backups; do mkdir -p "$dir"; [[ -w "$dir" ]] && printf '[OK]   writable %s\n' "$dir" || { printf '[FAIL] not writable %s\n' "$dir"; status=1; }; done
printf '\nOllama\n'
if curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then printf '[OK]   Ollama API reachable\n'; else printf '[INFO] Ollama not reachable at default URL; studio UI still works without it\n'; fi
printf '\nPiper TTS\n'
if curl -fsS --max-time 2 http://127.0.0.1:5000/info >/dev/null 2>&1; then printf '[OK]   Piper TTS reachable\n'; else printf '[INFO] Piper TTS not reachable; chat still works without speech\n'; fi
printf '\nPort\n'
if command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -q ':9367 '; then printf '[INFO] port 9367 is already in use\n'; else printf '[OK]   default port 9367 appears available\n'; fi
exit "$status"
