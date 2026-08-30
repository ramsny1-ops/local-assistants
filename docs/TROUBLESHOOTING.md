# Troubleshooting

## Ollama is running but chat returns HTTP 400

Version 2.1 retries a rejected `/api/chat` request once with a minimal compatibility payload containing only `model`, `messages`, and `stream`. This handles models that run correctly in the Ollama terminal but reject optional chat fields such as model-specific thinking controls or generation options.

The first Ollama error body is written to the local application log so the failure is inspectable without exposing a raw error in the UI.

Check directly:

```bash
curl http://127.0.0.1:11434/api/tags
ollama list
```

Then verify the Studio configuration points at:

```text
http://127.0.0.1:11434
```


## The dashboard is visible but Ollama says Offline

Run:

```bash
ollama serve
```

Then:

```bash
bash scripts/check-ollama.sh
```

The application itself should not need restarting unless you changed the configured Ollama URL.

## No models appear

Run:

```bash
ollama list
```

If the list is empty, install a compatible local model using Ollama before trying to chat.

## Port 9367 is already used

Run:

```bash
ss -ltnp | grep 9367
```

You can change the port from Settings and restart the server, or change `.env` for a clean first run.

## Saved port does not change immediately

This is expected. The active server cannot safely rebind itself while serving the current browser session.

Restart after saving the new port.

## Workspace file will not open

Possible causes:

- file is larger than the editor safety limit
- file is not UTF-8 text
- path is outside the configured workspace
- filesystem permissions deny access

## Search is slow

The search service skips `node_modules`, `.git`, `dist`, `build` and other common generated directories.

For very large repositories, a future indexed search implementation would be more appropriate.

## Chat request fails immediately

Check:

1. Ollama status.
2. Model exists.
3. Model name in the selector matches `ollama list`.
4. Requested context is reasonable for your machine.
5. Logs page for the corresponding request ID.

## High RAM use

Reduce:

- context size
- maximum output
- model size
- keep-alive duration

The Heavy profile is intentionally demanding.

## Old UI appears after extracting a new package

Extract into a new directory and hard refresh the browser.

Do not mix files from earlier experimental versions.

## Database is corrupted or unwanted

First create a backup if possible.

To reset application state while keeping workspace files:

```bash
bash scripts/reset-data.sh
```

The script requires typing `RESET`.

## Package verification fails

Run:

```bash
bash scripts/verify-package.sh
```

Read each missing or failed line before running the server.


## Voice says Piper is offline

Run:

```bash
bash scripts/check-tts.sh
```

If Piper has not been installed:

```bash
bash scripts/install-piper.sh
bash scripts/start-piper.sh
```

The Studio itself does not need to be restarted when Piper comes online. Reopen the Voice modal and it will check the service again.
