# Architecture

## High-level view

```text
Browser
  |
  | same-origin HTTP
  v
Express Application
  |
  +-- API v2 Router
  |     |
  |     +-- Conversation Service ---- SQLite
  |     +-- Resource Service -------- SQLite
  |     +-- Settings Service -------- SQLite
  |     +-- Database Service -------- SQLite
  |     +-- Workspace Service ------- local workspace directory
  |     +-- Command Service -------- safe process allowlist
  |     +-- System Service ---------- OS and process APIs
  |     +-- Ollama Service ---------- local Ollama API
  |
  +-- Static Frontend
```

## Startup architecture

The app intentionally separates server readiness from optional local-service readiness.

Server-side startup:

```text
load modules
  -> create data directories
  -> open SQLite
  -> run idempotent migrations
  -> read persisted network host and port
  -> start Express
```

Browser startup:

```text
HTML and CSS paint
  -> app.js binds events
  -> real dashboard is visible
  -> bootstrap request begins
  -> startup terminal begins visible checks
  -> each service updates independently
```

No startup check has authority to hide the UI.

## Layer responsibilities

### constants

Shared stable values, API version and status codes.

### config

Environment parsing and absolute application paths.

### interfaces

API contracts, model configuration, resource types and Zod validation schemas.

### middleware

Cross-cutting HTTP concerns:

- request IDs
- validation
- request logging
- not found behavior
- error handling

### utilities

Small reusable helpers such as API response envelopes, async handler and workspace path containment.

### database

Database connection and schema migration.

### services

Business and integration logic. Routes should remain orchestration-focused rather than owning file, database or Ollama logic.

### routes/v2

HTTP transport layer for API version 2.

### public

Offline frontend assets.

## Data architecture

SQLite holds structured studio state.

Source files remain normal filesystem files under the workspace directory.

This separation avoids storing the user's codebase as opaque blobs inside the database.

## Generic resources

System designs, algorithms and refactor records share the same persistence shape.

This is deliberate DRY architecture.

Each resource has:

```text
id
type
title
body
status
metadata
created_at
updated_at
```

The resource type preserves domain identity while avoiding seven nearly identical tables and services.

## Chat architecture

The browser posts message history and generation options to API v2.

The backend:

1. validates the request
2. ensures a conversation record exists
3. persists the user message
4. opens an Ollama streaming request
5. forwards each NDJSON event
6. accumulates assistant content
7. reads final token metrics
8. stores the assistant response
9. emits a studio completion event

The browser updates token estimates during generation and replaces them with exact values at completion.

## Workspace architecture

All workspace paths pass through `resolveInside`.

Conceptually:

```text
requested relative path
  -> resolve against workspace root
  -> verify candidate remains under root
  -> perform operation
```

This is the main filesystem trust boundary.

## Command architecture

The frontend never submits an arbitrary shell command.

It submits a command ID.

The server maps that ID to a fixed executable and fixed argument list.

Example:

```text
ollama-list
  -> command: ollama
  -> args: [list]
```

No shell interpolation is used.

## API response architecture

Every standard route reuses one success or failure response utility.

Benefits:

- consistent response schema
- consistent API version metadata
- request ID correlation
- less duplicated status handling
- easier future tracing

## Failure isolation

Optional systems should fail independently.

Examples:

- Ollama offline: chat disabled, workspace and engineering records still work
- model list error: UI still opens
- command missing: command result shows error, database remains usable
- no workspace files: explorer shows empty state

## Future agent architecture

The tool-permission table is designed for a future controlled tool-calling loop.

A safe future flow would be:

```text
model proposes tool call
  -> validate tool schema
  -> check permission
  -> if allow: execute
  -> if ask: render approval diff or action
  -> if deny: return denied tool result
  -> append tool result to model context
```

Write, delete, shell and external network actions should never silently inherit read permissions.


## Local speech architecture

Assistant speech is intentionally split into generation and playback responsibilities. Express proxies the localhost Piper HTTP API, while the browser decodes the returned WAV with Web Audio. Piper handles voice and speaking speed. Web Audio handles pitch, volume, pause, resume and stop. Piper is optional and never blocks Studio startup.
