# API v2 Reference

Base URL:

```text
http://127.0.0.1:9367/api/v2
```

All standard JSON responses use a consistent envelope with `success`, `data` or `error`, and `meta` containing `requestId`, timestamp and API version.

## Health

### GET /health

Purpose: lightweight readiness check.

Expected status: 200.

Example:

```bash
curl http://127.0.0.1:9367/api/v2/health
```

## Bootstrap

### GET /bootstrap

Returns profile, settings, system snapshot, database status and bounded Ollama status in one convenience payload.

The frontend does not wait for bootstrap before painting the UI.

## System

### GET /system

Returns OS, CPU, memory, runtime, process and timestamp data.

## Ollama

### GET /ollama/status

Returns whether Ollama is reachable, measured local response time, model count and configured URL.

### GET /models

Proxies the local Ollama tags endpoint into the normal API envelope.

If Ollama is unavailable this endpoint can fail while the rest of the studio remains operational.

## Chat

### POST /chat

Content type: `application/json`.

Response type: `application/x-ndjson`.

Body:

```json
{
  "conversationId": null,
  "model": "qwen-model-name",
  "messages": [
    { "role": "user", "content": "Review this code" }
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

Validation rules include bounded temperature, context, output tokens, message count and message size.

Stream events:

```json
{"type":"ollama", "message":{"role":"assistant","content":"Hello"}}
```

Final studio event:

```json
{
  "type":"studio.done",
  "conversationId":"uuid",
  "responseMs":4200,
  "promptTokens":500,
  "responseTokens":300
}
```

Error event after stream headers are already sent:

```json
{"type":"studio.error","message":"..."}
```

## Conversations

### GET /conversations

List conversations ordered by most recently updated.

### POST /conversations

```json
{
  "title": "Express review",
  "model": "qwen-model-name"
}
```

Status: 201.

### GET /conversations/:id

Returns conversation metadata and ordered messages.

### PATCH /conversations/:id

```json
{ "title": "New title" }
```

### DELETE /conversations/:id

Deletes one conversation and cascades its messages.

### DELETE /conversations

Deletes all conversations.

### GET /conversations/:id/export

Downloads local JSON export.

## Profile

### GET /profile

Fields:

```text
name
role
bio
githubUrl
techStack
imageData
```

### PATCH /profile

Partial update. Image data is size-limited by validation and the frontend.

## Settings

### GET /settings

Returns the complete key/value settings map.

### PATCH /settings

Accepts a key/value map.

Typical keys:

```text
appearance.theme
appearance.codeTheme
appearance.codeFont
appearance.codeFontSize
appearance.lineHeight
appearance.animationSpeed
model.profile
model.default
generation.heavy
generation.balanced
generation.fast
network.host
network.port
network.mode
network.ollamaUrl
database.autoOptimize
security.workspaceOnly
security.shellMode
security.outboundNetwork
```

Host and port changes require restart.

## Confidence Review

### POST /reviews/confidence

Runs a local model self-assessment of one assistant answer and returns a score from 0 to 10, rationale and uncertainties. The UI labels this clearly as self-assessment rather than independent verification.

Request:

```json
{
  "model": "installed-model-name",
  "question": "Original user question",
  "answer": "Assistant answer"
}
```

The backend requests structured JSON from Ollama with low temperature.

## Workspace

### GET /workspace?path=src

Lists one directory.

### GET /workspace/file?path=src/server.ts

Reads one UTF-8 text file within size limits.

### PUT /workspace/file

```json
{
  "path": "src/server.ts",
  "content": "console.log('hello')"
}
```

Creates or replaces the file under the configured workspace root.

### POST /workspace/folder

```json
{ "path": "src/services" }
```

### DELETE /workspace?path=example.txt

Backend capability exists for controlled tooling. The current primary workspace UI does not expose a prominent delete button by default.

### GET /workspace/search?q=router

Performs bounded text search, skipping common generated directories and oversized files.

## Resource modules

Supported resource types:

```text
system-designs
algorithms
refactors
```

### GET /resources/:type

List records.

### POST /resources/:type

```json
{
  "title": "Design HTTP response wrapper",
  "body": "Move response metadata into one helper",
  "status": "active",
  "metadata": {
    "confidence": "high"
  }
}
```

Status: 201.

### PATCH /resources/:type/:id

Updates title, body, status or metadata.

### DELETE /resources/:type/:id

Deletes the record.

## Database

### GET /database

Returns engine, path, file name, size, page count, page size, journal mode and foreign key state.

### POST /database/optimize

Runs `PRAGMA optimize`.

### POST /database/backup

Creates a timestamped local SQLite copy under `data/backups`.

### POST /database/vacuum

Runs `VACUUM`. The UI asks for confirmation first.

### POST /database/reset

Resets SQLite-backed studio state and restores defaults while preserving workspace source files. The UI requires two-step confirmation including typing `RESET`.

## Logs

### GET /logs?limit=500

Returns recent newline-delimited JSON application log records as JSON array data.

### DELETE /logs

Clears the application log file.

## Commands

### GET /commands

Returns predefined safe command IDs.

### POST /commands/:id/run

Runs one allowlisted command inside the configured workspace directory.

Arbitrary command strings are not accepted.

## Tools

### GET /tools

Returns permission rows.

### PATCH /tools/:id

```json
{ "permission": "ask" }
```

Allowed values:

```text
allow
ask
deny
```

## Documentation discovery

### GET /docs

Returns API version, base path, route groups and documentation file names.

## Error examples

### Validation error

Status: 422.

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body validation failed",
    "details": {}
  },
  "meta": {
    "requestId": "...",
    "timestamp": "...",
    "apiVersion": "v2"
  }
}
```

### Unknown API route

Status: 404.

Code:

```text
API_ROUTE_NOT_FOUND
```

### Rate limit

Status: 429.

Rate-limit response behavior is provided by `express-rate-limit` with standard headers.

## Versioning policy

Version 2 is represented in both the URL and response metadata.

Breaking API contract changes should move to a future `/api/v3` rather than silently changing `/api/v2` semantics.

Non-breaking additions may be added to v2 while preserving existing fields and routes.


## Text-to-speech

### GET /api/v2/tts/status
Returns local Piper availability and latency.

### GET /api/v2/tts/voices
Returns voices already available to the local Piper service.

### POST /api/v2/tts/synthesize
Generates a WAV response locally.

```json
{
  "text": "Hello from your assistant.",
  "voice": "en_US-lessac-medium",
  "speed": 1.0
}
```

Response content type: `audio/wav`. See `docs/TTS.md`.
