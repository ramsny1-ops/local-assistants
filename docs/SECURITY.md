# Security Model

Awesome Local AI Studio is designed primarily for trusted local use.

## Default network posture

The default bind host is:

```text
127.0.0.1
```

This prevents normal remote hosts from connecting directly to the server.

The default Ollama URL is also loopback.

## HTTP protections

The Express stack includes:

- Helmet
- Content Security Policy
- local-origin CORS
- request body size limits
- request rate limiting
- request IDs
- centralized errors
- validation with Zod

## Content Security Policy

The frontend is expected to load its scripts, styles and images locally.

The policy blocks general remote script execution and frame embedding.

## CORS

Local-only mode permits localhost and 127.0.0.1 origins.

LAN mode may permit RFC1918 private origins.

LAN mode should only be used on a trusted network.

## Filesystem sandbox

Workspace operations resolve paths under one configured workspace root.

Attempts to escape the root with traversal paths are rejected.

The search engine also ignores common generated or sensitive project-management directories such as `.git` and `node_modules`.

## File size boundaries

Editor reads and writes are bounded to avoid accidentally loading very large files into memory through the browser API.

## Command execution

The server does not offer a generic `exec(commandString)` endpoint.

Only predefined command IDs are available.

This substantially reduces shell-injection risk.

## Tool permissions

The SQLite tool policy supports `allow`, `ask` and `deny`.

Recommended defaults:

```text
workspace.list     allow
workspace.read     allow
workspace.search   allow
workspace.write    ask
workspace.create   ask
workspace.delete   deny
command.safe       ask
network.external   deny
```

## Database

SQLite foreign keys are enabled.

WAL mode is used for local concurrency characteristics.

Backups are local files under the data directory.

## Secrets

Do not store API tokens, SSH private keys, browser cookies or production secrets in prompt history unless you intentionally want them persisted locally in SQLite.

Do not point the workspace at a sensitive home directory.

Use a dedicated development folder.

## Public internet exposure

This package is not intended to be directly exposed to the public internet.

If public or multi-user deployment is needed, add a separate deployment security design covering:

- authentication
- authorization
- TLS termination
- CSRF
- reverse proxy
- audit trail
- secrets management
- origin policy
- model resource abuse protection
- tenant isolation

Do not treat localhost safety assumptions as internet security.

## Destructive operations

The frontend asks for confirmation before actions such as deleting all conversations, clearing logs or vacuuming the database.

Backend APIs still assume a trusted local caller. Network exposure changes that threat model.

## Model output

AI-generated code is untrusted content.

The studio displays generated output but does not automatically execute it.

Future model tools should preserve this separation and require explicit approval for writes and commands.

## Local TTS boundary

Piper is configured on `127.0.0.1:5000` by default and should not be exposed directly to the LAN or public internet. The browser calls the Studio's `/api/v2/tts/*` routes, and the Bun backend is the only component that contacts Piper. TTS request text is limited by validation before it is forwarded.
