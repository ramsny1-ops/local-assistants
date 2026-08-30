#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
required=(
  package.json tsconfig.json .env.example README.md PACKAGE_CONTENTS.txt
  src/server.ts src/app.ts src/config/env.ts src/constants/app.ts src/constants/http.ts
  src/db/database.ts src/db/migrations.ts src/routes/v2/index.ts src/services/ollama.service.ts src/services/tts.service.ts
  public/index.html public/app.css public/app.js public/assets/developer.svg
  docs/API.md docs/ARCHITECTURE.md docs/SECURITY.md docs/DATABASE.md docs/OFFLINE-FIRST.md docs/TROUBLESHOOTING.md docs/SYSTEM-DESIGN.md docs/TTS.md
  scripts/doctor.sh scripts/check-ollama.sh scripts/check-tts.sh scripts/install-piper.sh scripts/start-piper.sh scripts/docker.sh scripts/verify-package.sh
)
failed=0
printf 'Awesome Local AI Studio v2.3 package verification\n'
printf 'API target: v2\n\n'
for item in "${required[@]}"; do
  if [[ -e "$item" ]]; then printf 'OK   %s\n' "$item"; else printf 'MISS %s\n' "$item"; failed=1; fi
done
printf '\nStructural checks\n'
if grep -R --exclude='*.md' --exclude='PACKAGE_CONTENTS.txt' -n '/api/v1' src public >/dev/null 2>&1; then
  printf 'FAIL legacy /api/v1 reference found\n'; failed=1
else
  printf 'OK   no runtime /api/v1 references\n'
fi
if grep -R --exclude='*.md' -niE '(login|password|session[_ -]?auth|jwt)' src public/index.html public/app.js >/dev/null 2>&1; then
  printf 'WARN authentication-like wording found; inspect manually\n'
else
  printf 'OK   no login/auth runtime feature\n'
fi
if grep -nE 'data-view="(projects|todos|notes|api-designs)"' public/index.html >/dev/null 2>&1; then
  printf 'FAIL removed navigation module is still rendered\n'; failed=1
else
  printf 'OK   removed modules are absent from navigation\n'
fi
if grep -nE '"(projects|todos|notes|api-designs)"' src/constants/app.ts >/dev/null 2>&1; then
  printf 'FAIL removed resource type is still accepted by API\n'; failed=1
else
  printf 'OK   API resource types match the simplified product\n'
fi
if grep -nE '(startupTerminal|quickStatus|Startup activity|Quick status)' public/index.html >/dev/null 2>&1; then
  printf 'FAIL welcome screen contains diagnostic widgets\n'; failed=1
else
  printf 'OK   welcome screen has no logs or quick-status widgets\n'
fi

if grep -n 'conversation-panel' public/index.html >/dev/null 2>&1; then
  printf 'FAIL conversation history still occupies chat layout\n'; failed=1
else
  printf 'OK   conversation history moved out of chat layout\n'
fi
if ! grep -n 'id="conversationsBtn"' public/index.html >/dev/null 2>&1; then
  printf 'FAIL Conversations menu action missing\n'; failed=1
else
  printf 'OK   Conversations available from sidebar menu\n'
fi
if grep -n '<div id="toolPermissions"' public/index.html >/dev/null 2>&1; then
  printf 'FAIL tool permissions still rendered as permanent page content\n'; failed=1
else
  printf 'OK   tool permissions removed from permanent page layout\n'
fi
if ! grep -n 'textarea { resize:none !important; }' public/app.css >/dev/null 2>&1; then
  printf 'FAIL textarea resize lock missing\n'; failed=1
else
  printf 'OK   textarea mouse resizing disabled\n'
fi
if grep -n 'strong>Local AI' public/app.js >/dev/null 2>&1; then
  printf 'FAIL old Local AI conversation label found\n'; failed=1
else
  printf 'OK   assistant label is neutral\n'
fi

if ! grep -n 'id="voiceSettingsBtn"' public/index.html >/dev/null 2>&1; then
  printf 'FAIL Voice menu action missing
'; failed=1
else
  printf 'OK   Voice settings available from sidebar
'
fi
if ! grep -n '/tts/synthesize' src/routes/v2/index.ts >/dev/null 2>&1; then
  printf 'FAIL TTS synthesis API missing
'; failed=1
else
  printf 'OK   local TTS API routes present
'
fi
if ! grep -n 'PIPER_URL=' .env.example >/dev/null 2>&1; then
  printf 'FAIL Piper environment configuration missing
'; failed=1
else
  printf 'OK   Piper environment configuration present
'
fi

node --check public/app.js >/dev/null && printf 'OK   frontend JavaScript syntax\n' || failed=1
printf '\n'
if [[ $failed -eq 0 ]]; then printf 'Package verification PASSED\n'; else printf 'Package verification FAILED\n'; exit 1; fi
