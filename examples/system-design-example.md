# Local Code Review Pipeline

Goal: Review a selected workspace file with a local model without automatically modifying the file.

## Components

Browser UI
Express API v2
Workspace Service
Ollama Service
SQLite

## Flow

1. User selects a file.
2. Workspace Service reads it from the sandbox.
3. Browser includes the file as model context.
4. Ollama streams a review.
5. UI shows token count, timestamp and response duration.
6. User decides whether to edit the source file.

## Security boundary

The model receives text context but has no automatic shell or filesystem execution path.
