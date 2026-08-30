#!/usr/bin/env bash
set -euo pipefail
URL="${OLLAMA_URL:-http://127.0.0.1:11434}"
printf 'Checking Ollama at %s\n' "$URL"
if ! command -v curl >/dev/null 2>&1; then echo 'curl is required by this diagnostic script'; exit 1; fi
if ! curl -fsS --max-time 3 "$URL/api/tags" -o /tmp/awesome-local-ai-models.json; then
  echo 'Ollama is not reachable.'
  echo 'Start it with: ollama serve'
  exit 1
fi
printf 'Ollama is reachable.\n\nInstalled models:\n'
if command -v python3 >/dev/null 2>&1; then
  python3 - <<'PY'
import json
p='/tmp/awesome-local-ai-models.json'
data=json.load(open(p))
models=data.get('models',[])
if not models: print('  No models installed')
for m in models: print('  -',m.get('name','unknown'))
PY
else
  cat /tmp/awesome-local-ai-models.json
fi
rm -f /tmp/awesome-local-ai-models.json
