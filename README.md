# Awesome Local AI Studio

Version 2.3.0

Awesome Local AI Studio is an offline-first local AI development environment built around Bun, TypeScript, Express, SQLite and Ollama. It is designed as a serious developer workspace rather than a thin chatbot wrapper.

The application opens directly to a clean ChatGPT-style welcome screen. There is no blocking splash screen, startup terminal, quick-status panel, telemetry card, or database card on Home. Local services initialize in the background while the welcome composer is already usable.

There is deliberately no login system in this release. A fresh installation has no username, no password, no session gate and no hidden authentication state.


## Version 2.3 local voice responses

Version 2.3 adds fully local text-to-speech for assistant replies using Piper. The Studio can discover locally downloaded Piper voices, auto-speak completed responses, or speak any saved assistant response on demand. A dedicated Voice modal provides designed minus and plus controls plus sliders for speed, pitch and volume, together with Play, Pause and Stop controls.

The speech path remains local:

```text
Assistant response
      |
      v
POST /api/v2/tts/synthesize
      |
      v
Bun / Express TTS service
      |
      v
Piper on 127.0.0.1:5000
      |
      v
WAV audio -> Web Audio playback
```

Install Piper once with:

```bash
bash scripts/install-piper.sh
```

Start the local speech engine with:

```bash
bash scripts/start-piper.sh
```

See `docs/TTS.md` for the full design, API, systemd example and troubleshooting details.

## Version 2.2 interface refinement

Version 2.2 focuses on usable screen space and cleaner interaction surfaces:

- the chat page uses the full content width instead of permanently reserving a conversation-history column
- Conversations is a dedicated sidebar action that opens history in a focused modal
- Tool Permissions is opened from System as a modal instead of occupying a permanent page section
- all textareas have browser mouse resizing disabled so the layout cannot be visually broken by dragging resize handles
- sidebar, menu, command, history, system and related navigation controls use local inline SVG icons
- assistant responses are labeled `Assistant`, not `Local AI`
- top-bar height and content padding are reduced slightly to reclaim space on laptop and tablet displays
- no CDN or remote icon package is required; the SVG interface remains offline-first

## Core goals

The project is built around the following goals:

- offline-first operation after dependencies and Ollama models are installed
- API version 2 under `/api/v2`
- immediate UI rendering with non-blocking diagnostics
- local Ollama model discovery and streaming chat
- Heavy, Balanced and Fast model profiles
- professional parameter controls using sliders plus dedicated minus and plus buttons
- no browser-default number input spinners
- SQLite persistence for conversations, settings, system-design records, algorithm records and refactor records
- workspace folders, files, editing and code search
- syntax preview with offline themes
- adjustable code font, size, line height and motion
- themed scrollbars that follow the selected app theme
- live token estimates while a response streams
- exact prompt and generation token counts when Ollama provides them
- response timestamps and response duration
- system memory, CPU, runtime and process telemetry
- logs and safe command execution
- database maintenance and local backup
- tool permission controls
- strong local security defaults
- local Piper TTS with voice selection, speed, pitch, volume and playback controls
- large documentation surface for API, architecture, security, database, TTS and troubleshooting

## What the first screen does

Home is intentionally minimal. It behaves like a clean new-chat screen rather than a dashboard.

Immediately visible:

- local time
- personalized greeting
- one large local-AI prompt composer
- current local model label
- normal sidebar and top navigation

Home deliberately does not show:

- startup logs
- quick status cards
- system telemetry
- database telemetry
- project counters
- todo counters
- notes
- diagnostic panels

Ollama, SQLite, profile settings and model discovery initialize in the background. If Ollama is unavailable, the application remains open and the sidebar simply reports that Ollama is offline.

## Technology stack

### Runtime and server

- Bun
- TypeScript
- Express 5

### Database

- Bun built-in SQLite
- WAL journaling
- foreign keys
- busy timeout
- PRAGMA optimize
- local backups

### Security middleware

- Helmet
- Content Security Policy
- local-origin CORS policy
- rate limiting
- request body limits
- request IDs
- workspace path containment
- command allowlist

### Frontend

- HTML
- CSS
- vanilla JavaScript
- no React requirement
- no frontend build step
- no CDN
- no Google Fonts
- no remote syntax-highlighting dependency

### AI and speech

- Ollama
- any locally installed Ollama chat model
- intended especially for coding models such as Qwen Coder variants
- Piper local neural TTS
- Web Audio playback control

## Project structure

```text
awesome-local-ai-studio-v2.3/
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── package.json
├── tsconfig.json
├── README.md
├── PACKAGE_CONTENTS.txt
│
├── src/
│   ├── server.ts
│   ├── app.ts
│   ├── config/
│   │   └── env.ts
│   ├── constants/
│   │   ├── app.ts
│   │   └── http.ts
│   ├── interfaces/
│   │   ├── api.ts
│   │   ├── models.ts
│   │   ├── resources.ts
│   │   └── validation.ts
│   ├── middlewares/
│   │   ├── error-handler.ts
│   │   ├── not-found.ts
│   │   ├── request-id.ts
│   │   ├── request-logger.ts
│   │   └── validate.ts
│   ├── utils/
│   │   ├── api-response.ts
│   │   ├── async-handler.ts
│   │   └── files.ts
│   ├── db/
│   │   ├── database.ts
│   │   └── migrations.ts
│   ├── services/
│   │   ├── command.service.ts
│   │   ├── conversation.service.ts
│   │   ├── database.service.ts
│   │   ├── logger.service.ts
│   │   ├── ollama.service.ts
│   │   ├── resource.service.ts
│   │   ├── settings.service.ts
│   │   ├── system.service.ts
│   │   └── workspace.service.ts
│   └── routes/
│       └── v2/
│           └── index.ts
│
├── public/
│   ├── index.html
│   ├── app.css
│   ├── app.js
│   └── assets/
│       └── developer.svg
│
├── data/
│   └── .gitkeep
├── workspace/
│   └── .gitkeep
│
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── SECURITY.md
│   ├── DATABASE.md
│   ├── OFFLINE-FIRST.md
│   ├── SYSTEM-DESIGN.md
│   └── TROUBLESHOOTING.md
│
└── scripts/
    ├── verify-package.sh
    ├── doctor.sh
    ├── doctor.ps1
    ├── check-ollama.sh
    ├── check-ollama.ps1
    ├── docker.sh
    └── reset-data.sh
```

## Quick start

### 1. Extract

```bash
unzip awesome-local-ai-studio-v2.3.zip
cd awesome-local-ai-studio-v2.3
```

### 2. Create your environment file

```bash
cp .env.example .env
```

### 3. Install dependencies

```bash
bun install
```

### 4. Verify the package

```bash
bun run verify
```

or directly:

```bash
bash scripts/verify-package.sh
```

### 5. Run diagnostics

```bash
bun run doctor
```

### 6. Start Ollama

In another terminal:

```bash
ollama serve
```

Check it:

```bash
bun run check:ollama
```

### 7. Optional: install and start local speech

Install Piper and the default local voice once:

```bash
bun run tts:install
```

Start Piper in another terminal:

```bash
bun run tts:start
```

Check it:

```bash
bun run tts:check
```

Speech is optional. The Studio and Ollama chat continue to work when Piper is stopped.

### 8. Start the studio

```bash
bun run dev
```

Open:

```text
http://127.0.0.1:9367
```

API health:

```text
http://127.0.0.1:9367/api/v2/health
```

## Fresh installation behavior

A new installation should do this:

```text
Start server
  ↓
Create data directories
  ↓
Create or migrate SQLite
  ↓
Listen on configured host and port
  ↓
Browser loads real dashboard immediately
  ↓
Dashboard progressively checks local services
```

It should not do this:

```text
Start server
  ↓
Show empty splash screen
  ↓
Wait for Ollama
  ↓
Wait for models
  ↓
Wait for database
  ↓
Wait indefinitely
```

## API versioning

This release is API v2.

Base path:

```text
/api/v2
```

Examples:

```text
GET  /api/v2/health
GET  /api/v2/bootstrap
GET  /api/v2/system
GET  /api/v2/ollama/status
GET  /api/v2/models
POST /api/v2/chat
```

There are no runtime `/api/v1` routes in this package.

## Standard API response

Successful non-streaming APIs return:

```json
{
  "success": true,
  "data": {
    "status": "ok"
  },
  "meta": {
    "requestId": "54ae...",
    "timestamp": "2026-08-29T07:14:03.123Z",
    "apiVersion": "v2"
  }
}
```

Errors return:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body validation failed",
    "details": {}
  },
  "meta": {
    "requestId": "54ae...",
    "timestamp": "2026-08-29T07:14:03.123Z",
    "apiVersion": "v2"
  }
}
```

## HTTP status code strategy

Shared constants are defined in:

```text
src/constants/http.ts
```

Important codes:

```text
200 OK
201 Created
204 No Content
400 Bad Request
404 Not Found
409 Conflict
413 Payload Too Large
422 Unprocessable Entity
429 Too Many Requests
500 Internal Server Error
502 Bad Gateway
503 Service Unavailable
```

Input validation errors use 422.

## Chat streaming

The chat route is:

```text
POST /api/v2/chat
```

It returns newline-delimited JSON while Ollama generates.

Example request:

```json
{
  "model": "qwen-coder-model-name",
  "messages": [
    {
      "role": "user",
      "content": "Review this Express middleware"
    }
  ],
  "options": {
    "temperature": 0.2,
    "top_p": 0.9,
    "top_k": 40,
    "num_ctx": 32768,
    "num_predict": 8192,
    "repeat_penalty": 1.1
  },
  "keepAlive": "30m",
  "think": true
}
```

A stream line from Ollama is wrapped as:

```json
{"type":"ollama","message":{"role":"assistant","content":"The"}}
```

The studio appends a final metadata event:

```json
{
  "type": "studio.done",
  "conversationId": "...",
  "responseMs": 4831,
  "promptTokens": 612,
  "responseTokens": 441
}
```

That allows the frontend to display:

- estimated tokens during generation
- exact generated tokens when complete
- prompt tokens
- response duration
- timestamp
- context percentage

## Heavy model profile

Heavy is the default configuration.

Default Heavy profile:

```json
{
  "temperature": 0.2,
  "top_p": 0.9,
  "top_k": 40,
  "num_ctx": 32768,
  "num_predict": 8192,
  "repeat_penalty": 1.1,
  "keepAlive": "30m",
  "think": true
}
```

Balanced:

```json
{
  "temperature": 0.3,
  "top_p": 0.9,
  "top_k": 40,
  "num_ctx": 16384,
  "num_predict": 4096,
  "repeat_penalty": 1.1,
  "keepAlive": "15m",
  "think": false
}
```

Fast:

```json
{
  "temperature": 0.2,
  "top_p": 0.85,
  "top_k": 30,
  "num_ctx": 8192,
  "num_predict": 2048,
  "repeat_penalty": 1.05,
  "keepAlive": "5m",
  "think": false
}
```

Heavy is a preference, not a promise that every machine can run 32K context efficiently. The UI allows lowering the context with a slider or dedicated minus and plus buttons.

## Designed parameter controls

The application intentionally does not use default browser number controls with small up and down arrows.

Values such as:

- temperature
- context size
- maximum output
- editor font size
- animation speed
- server port

use custom controls:

```text
[ − ]   32768   [ + ]
```

Where appropriate, a range slider is also available.

## Model discovery

The frontend calls:

```text
GET /api/v2/models
```

The backend reads Ollama:

```text
GET {OLLAMA_URL}/api/tags
```

No model name is hardcoded into the application.

If no model is found, the studio remains open and reports:

```text
No local model detected
```

## Conversations

Conversation features:

- create conversation
- local persistence
- reopen conversation
- token metrics per assistant message
- response time
- timestamp
- export as JSON
- delete one through the API
- delete all with explicit confirmation in the UI

Routes:

```text
GET    /api/v2/conversations
POST   /api/v2/conversations
GET    /api/v2/conversations/:id
PATCH  /api/v2/conversations/:id
DELETE /api/v2/conversations/:id
DELETE /api/v2/conversations
GET    /api/v2/conversations/:id/export
```

## Local sharing

This release interprets sharing as local export rather than automatically exposing the application to the internet.

The conversation Export action creates a local JSON file.

This design avoids accidentally turning a private Ollama workspace into a public service.

## Workspace

The workspace root defaults to:

```text
./workspace
```

Features:

- list files and folders
- navigate folders
- create files
- create folders
- read files
- edit files
- save files
- search text through the workspace
- syntax preview
- adjustable code font
- offline code theme

The workspace service blocks `..` path traversal outside the configured root.

Example create file:

```bash
curl -X PUT http://127.0.0.1:9367/api/v2/workspace/file \
  -H 'Content-Type: application/json' \
  -d '{"path":"src/example.ts","content":"export const answer = 42;"}'
```

Example search:

```bash
curl 'http://127.0.0.1:9367/api/v2/workspace/search?q=answer'
```

## Syntax rendering

The app includes a lightweight offline syntax preview for common JavaScript and TypeScript constructs.

It does not download a highlighter from a CDN.

Code theme options:

- Midnight
- Ocean
- Ember
- Paper

Application themes:

- Graphite
- Ocean
- Crimson
- Midnight

The app theme and code theme are independent.

## Themed scrollbars

Scrollbar colors are driven by the same theme variables as the rest of the interface.

For Chromium browsers:

```css
*::-webkit-scrollbar-track {
  background: var(--scroll-track);
}

*::-webkit-scrollbar-thumb {
  background: var(--scroll-thumb);
}
```

For Firefox:

```css
html {
  scrollbar-color: var(--scroll-thumb) var(--scroll-track);
}
```

Switching to Ocean or Crimson therefore does not leave a white or unrelated gray scrollbar behind.

## Profile

Profile fields are deliberately small:

- developer name
- role
- GitHub URL
- developer image

The previous bio and tech-stack fields were removed from the interface to keep Settings focused. The image is stored locally as a data URL in SQLite. The UI limits profile images to approximately 1.5 MB.

## System Design section

Route:

```text
/api/v2/resources/system-designs
```

A design record can contain:

```text
Goal
Components
Data flow
Failure modes
Security boundaries
Trade-offs
Mermaid source
Open questions
```

Example body:

```text
Browser
  -> Express API v2
      -> SQLite
      -> Workspace Service
      -> Ollama Service
          -> Local model
```

## Algorithms section

Route:

```text
/api/v2/resources/algorithms
```

Suggested entry template:

```text
Problem:

Inputs:

Outputs:

Approach:

Time complexity:

Space complexity:

Edge cases:

Example:
```

## Confidence ranking

Assistant responses can be sent to the local model for a structured self-assessment.

The review returns:

```text
score out of 10
rationale
uncertainties
```

The interface explicitly labels the result as model self-assessment, not independent verification. This avoids presenting a confidence number as proven correctness.

Route:

```text
POST /api/v2/reviews/confidence
```

## Refactor Lab

Route:

```text
/api/v2/resources/refactors
```

The UI allows storing a confidence label with a refactor record:

- High
- Medium
- Low

This is intentionally a user-managed confidence field rather than pretending that a heuristic score is objective truth.

Suggested record:

```text
Current issue:
Repeated response serialization in four route files.

Proposed refactor:
Move success/error response shape into api-response.ts.

Risk:
Low.

Expected result:
DRY response handling and consistent metadata.
```

## DRY principle

The application centralizes repeated concerns.

Examples:

- application constants in `src/constants/app.ts`
- HTTP statuses in `src/constants/http.ts`
- environment parsing in `src/config/env.ts`
- API success and failure responses in `src/utils/api-response.ts`
- async route handling in `src/utils/async-handler.ts`
- request validation in `src/middlewares/validate.ts`
- generic system-design/algorithm/refactor persistence in `resource.service.ts`
- workspace containment in `src/utils/files.ts`

## System telemetry

Route:

```text
GET /api/v2/system
```

Information includes:

- operating system platform
- OS release
- architecture
- hostname
- uptime
- CPU core count
- CPU model
- load average
- total memory
- free memory
- used memory
- process RSS
- process heap
- Bun runtime version
- process ID
- timestamp

Example:

```bash
curl http://127.0.0.1:9367/api/v2/system
```

## Logs

Application logs are stored under:

```text
data/logs/app.log
```

The format is newline-delimited JSON.

Example:

```json
{"timestamp":"2026-08-29T07:42:11.000Z","level":"INFO","message":"HTTP request","method":"GET","path":"/system","status":200,"durationMs":4}
```

Log UI supports:

- refresh
- text filter
- level filter
- clear with confirmation

Routes:

```text
GET    /api/v2/logs
DELETE /api/v2/logs
```

## Commands

The System section contains safe commands.

The backend does not accept arbitrary shell strings.

Current allowlist:

```text
bun --version
node --version
git --version
git status --short
ollama --version
ollama list
```

Routes:

```text
GET  /api/v2/commands
POST /api/v2/commands/:id/run
```

A hard timeout terminates long-running commands.

## Tool permissions

The local tool policy table supports:

```text
allow
ask
deny
```

Default philosophy:

```text
read/list/search     allow
write/create         ask
delete               deny
safe command         ask
external network     deny
```

The current UI exposes permission configuration as groundwork for more agentic model tooling.

## Database

Database file:

```text
data/studio.sqlite
```

Main tables:

```text
app_settings
profile
conversations
messages
resources
tool_permissions
```

There are intentionally no user, password or login-session tables.

### Optimize

```bash
curl -X POST http://127.0.0.1:9367/api/v2/database/optimize
```

### Backup

```bash
curl -X POST http://127.0.0.1:9367/api/v2/database/backup
```

Backups go to:

```text
data/backups/
```

### Vacuum

```bash
curl -X POST http://127.0.0.1:9367/api/v2/database/vacuum
```

Vacuum is deliberately behind a user confirmation in the frontend.

## Networking

Defaults:

```text
Host: 127.0.0.1
Port: 9367
Mode: local-only
Ollama URL: http://127.0.0.1:11434
```

You can change the port from Settings using:

```text
[ − ] 9367 [ + ]
```

Host and port changes are persisted in SQLite and apply after a server restart.

This avoids attempting unsafe in-process rebinding of an active HTTP server.

## CORS behavior

Local-only mode permits browser requests from:

```text
http://localhost:<port>
http://127.0.0.1:<port>
```

LAN mode additionally permits RFC1918 private network origins.

Do not expose the application directly to the public internet without an authentication and reverse-proxy design that is outside the scope of this no-login local release.

## Security boundaries

This release has security controls but no login feature.

Security controls include:

- localhost default bind
- CSP
- Helmet
- CORS restrictions
- rate limiting
- JSON body limit
- Zod validation
- path containment
- maximum workspace file size
- excluded large/generated directories during workspace search
- command allowlist
- no arbitrary shell endpoint
- no arbitrary external URL fetch endpoint
- no automatic public sharing
- explicit destructive confirmations in the frontend

Read `docs/SECURITY.md` for the full model.

## No login by design

Version 2 intentionally contains no authentication UI or backend feature.

There is no:

- username
- password
- default password
- login modal
- login page
- JWT
- auth session
- user table
- hidden lock state

If multi-user or remote access is added in a future major version, it should be designed as a separate security feature rather than silently appearing in a local-first build.

## Offline-first behavior

At runtime the frontend uses only local assets.

It does not depend on:

- Google Fonts
- JavaScript CDNs
- CSS CDNs
- remote icons
- cloud AI
- hosted database
- cloud analytics

The normal runtime network relationship is:

```text
Browser -> local Express server -> local Ollama
```

## Environment variables

`.env.example`:

```dotenv
NODE_ENV=development
HOST=127.0.0.1
PORT=9367
OLLAMA_URL=http://127.0.0.1:11434
API_PREFIX=/api
REQUEST_BODY_LIMIT=4mb
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300
DATA_DIR=./data
WORKSPACE_DIR=./workspace
LOG_LEVEL=info
```

The API major version is intentionally fixed to v2 in application constants rather than being changed through environment configuration. Persisted network host and port settings take priority on the next server start after they are saved in the UI.

## JavaScript API example

```js
const response = await fetch("http://127.0.0.1:9367/api/v2/system");

if (!response.ok) {
  throw new Error(`HTTP ${response.status}`);
}

const payload = await response.json();

console.log(payload.data.memory);
```

## TypeScript API example

```ts
interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: {
    requestId: string;
    timestamp: string;
    apiVersion: string;
  };
}

interface SystemSnapshot {
  platform: string;
  arch: string;
  memory: {
    totalBytes: number;
    usedBytes: number;
  };
}

const response = await fetch("http://127.0.0.1:9367/api/v2/system");
const payload = await response.json() as ApiSuccess<SystemSnapshot>;

console.log(payload.data.platform);
```

## Chat streaming example in JavaScript

```js
const response = await fetch("http://127.0.0.1:9367/api/v2/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    model: "your-installed-model",
    messages: [
      {
        role: "user",
        content: "Explain this TypeScript function"
      }
    ],
    options: {
      temperature: 0.2,
      num_ctx: 32768,
      num_predict: 4096
    }
  })
});

const reader = response.body.getReader();
const decoder = new TextDecoder();
let buffer = "";

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";

  for (const line of lines) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);

    if (event.type === "ollama") {
      process.stdout.write(event.message?.content ?? "");
    }
  }
}
```

## Validation example

Invalid resource:

```bash
curl -i -X POST http://127.0.0.1:9367/api/v2/resources/system-designs \
  -H 'Content-Type: application/json' \
  -d '{"title":""}'
```

Expected status:

```text
422 Unprocessable Entity
```

## Request IDs

Every API request receives:

```text
X-Request-Id
```

The same identifier is included in API metadata and server logs.

This makes it possible to connect a frontend error to the exact backend request.

## Performance model

The frontend does not require Ollama to complete startup.

Service checks have timeouts.

Typical priority:

```text
UI paint                    immediate
API health                  fast local request
SQLite status               fast local request
system telemetry            fast local request
Ollama status               bounded request
model list                  bounded request
secondary data modules      background
```

If Ollama takes ten seconds to load a model, that delay belongs to generation, not to opening the studio.

## Animation philosophy

Motion is used for:

- view transitions
- message entry
- toast entry
- hover states

There is no long cinematic splash animation.

The motion multiplier can be adjusted from Settings.

`prefers-reduced-motion` is respected.

## Docker

Build:

```bash
bash scripts/docker.sh build
```

Start:

```bash
bash scripts/docker.sh up
```

Logs:

```bash
bash scripts/docker.sh logs
```

Stop:

```bash
bash scripts/docker.sh down
```

Docker keeps `data` and `workspace` mounted from the host.

The compose configuration uses `host.docker.internal` for Ollama.

## Windows PowerShell diagnostics

```powershell
./scripts/doctor.ps1
```

Ollama check:

```powershell
./scripts/check-ollama.ps1
```

The application itself still runs with Bun:

```powershell
bun install
bun run dev
```

## Package verification

Run:

```bash
bash scripts/verify-package.sh
```

The verifier checks important files, API version references and frontend JavaScript syntax.

Expected summary:

```text
Package verification PASSED
```

## Troubleshooting: UI loads but Ollama is offline

Check:

```bash
ollama serve
```

Then:

```bash
bash scripts/check-ollama.sh
```

The rest of the application should remain usable while Ollama is offline.

## Troubleshooting: port already in use

Check:

```bash
ss -ltnp | grep 9367
```

Change the port in Settings or `.env` before first database initialization.

Remember that a port saved from the UI is persisted in SQLite and applies after restart.

## Troubleshooting: browser shows an old UI

Make sure you extracted this package into a new directory.

Then hard refresh the browser.

The project serves static assets with no long development cache when `NODE_ENV=development`.

## Troubleshooting: typecheck fails before install

Run:

```bash
bun install
bun run typecheck
```

TypeScript dependencies are declared in `devDependencies`.

## Reset local application data

The reset script preserves workspace source files but removes SQLite data, logs and backups.

```bash
bash scripts/reset-data.sh
```

You must type:

```text
RESET
```

before it proceeds.

## What reset does not delete

It does not delete:

```text
workspace/
```

That protects your code from an application-state reset.

## Recommended supervisor demonstration

A strong demonstration flow is:

1. Start `ollama serve`.
2. Start `bun run dev`.
3. Open the studio.
4. Point out that the welcome screen renders immediately with no blocking loader.
5. Show that Home stays intentionally minimal: greeting, time and one local-AI composer.
6. Open System and show real RAM, CPU and Bun runtime information.
7. Open Chat and select the installed coding model.
8. Ask a small coding question and show streaming output.
9. Point out live token count and response time.
10. Open Workspace and create a file using the designed New file button.
11. Save code and show syntax preview.
12. Search for a symbol in the workspace.
13. Open System Design, Algorithms and Refactor Lab to show SQLite persistence.
15. Open Logs and correlate an API request with its status code and duration.
16. Show Database backup.
17. Show Settings and change theme, code theme or font size.
18. Show `/api/v2/health` directly in the browser.
19. Explain workspace sandbox and command allowlist.
20. Show the documentation folder and package verifier.

## Suggested supervisor explanation

You can describe the project as:

> Awesome Local AI Studio is an offline-first developer workspace that connects a local web interface to Ollama through a versioned Express API. It persists conversations and engineering work in SQLite, provides a sandboxed code workspace, exposes real system telemetry, streams model output with token and timing metrics, and keeps security-sensitive tools behind local boundaries and explicit permissions.

## Design decisions

### Why Bun

Bun provides:

- TypeScript execution
- fast startup
- built-in SQLite
- Web-compatible fetch
- modern JavaScript runtime APIs

### Why Express

Express provides an explicit HTTP architecture and familiar middleware model for:

- API versioning
- rate limiting
- CORS
- security headers
- status-code handling
- request logging
- validation

### Why SQLite

SQLite fits a local studio because it provides:

- one local database file
- transactions
- indexes
- no database server process
- backup portability
- reliable structured persistence

### Why no SPA framework

The frontend intentionally avoids a framework requirement to keep:

- runtime assets local
- build complexity low
- debugging direct
- bundle size small
- offline behavior predictable

## Future extensions

Possible future work:

- local embeddings and semantic project search
- richer syntax engine bundled locally
- Git diff viewer
- patch approval workflow
- model benchmark center
- structured AI code review endpoint
- local terminal multiplexer
- file tabs
- project-level context pinning
- safe model tool-calling loop
- optional LAN authentication as a separately designed major feature

A future authentication system should not be silently mixed into the current no-login local product.

## License

This starter package does not impose a license choice. Add a `LICENSE` file appropriate for your project before publishing publicly.

## Final verification checklist

Before presenting or committing:

```text
[ ] bun install succeeds
[ ] bun run typecheck succeeds
[ ] bun run verify succeeds
[ ] bun run doctor shows Bun available
[ ] /api/v2/health returns 200
[ ] dashboard renders immediately
[ ] startup terminal shows progress
[ ] Ollama offline does not hide the dashboard
[ ] installed models appear when Ollama is online
[ ] chat streams
[ ] token count updates
[ ] response time updates
[ ] conversation persists
[ ] workspace file can be created
[ ] workspace file can be saved
[ ] workspace search works
[ ] system-design records persist
[ ] algorithm records persist
[ ] refactor records persist
[ ] system design records persist
[ ] algorithm records persist
[ ] logs render
[ ] safe command runs
[ ] database backup works
[ ] theme changes scrollbar colors too
[ ] port uses custom minus and plus controls
[ ] no login screen exists
[ ] no /api/v1 runtime route exists
```

For deeper details, continue with the files in `docs/`.
