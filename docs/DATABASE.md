# Database Design

Engine: SQLite through Bun's built-in SQLite API.

Database file:

```text
data/studio.sqlite
```

## Pragmas

Configured at open:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA synchronous = NORMAL;
```

## Tables

### app_settings

Key/value configuration with JSON-encoded values.

### profile

Single local developer profile.

### conversations

Conversation metadata.

### messages

Conversation messages plus prompt token count, response token count and response duration.

### resources

Generic persistence for system designs, algorithms and refactor records.

### tool_permissions

Tool capability policy.

## Migrations

The current migration is idempotent and runs on server start.

Future schema changes should be moved into explicit ordered migration versions rather than growing one monolithic function indefinitely.

## Backup

The backup service checkpoints WAL before copying the database file.

Backups use timestamped names:

```text
data/backups/studio-2026-08-29T10-20-31-123Z.sqlite
```

## Optimize

`PRAGMA optimize` is safe for routine maintenance.

## Vacuum

Vacuum rewrites the SQLite file and may take longer on a large database. Use it intentionally rather than on every startup.

## Why source files are not stored in SQLite

The workspace is a normal filesystem tree so the same files remain usable by VS Code, Git, Bun and other tools.

SQLite stores application state, not the canonical source-code repository.
