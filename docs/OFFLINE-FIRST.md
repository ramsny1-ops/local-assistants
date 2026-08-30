# Offline-First Operation

The application is designed so normal use does not require an internet connection after installation and model download.

## Local dependencies

Runtime path:

```text
Browser
  -> local Express server
      -> local SQLite
      -> local workspace
      -> local Ollama
```

## Frontend assets

HTML, CSS, JavaScript and the developer placeholder SVG are served from `public/`.

No CDN is required.

## Model availability

Ollama models must already exist locally.

Use:

```bash
ollama list
```

to verify.

## Offline failure behavior

A missing internet connection should not affect normal UI startup.

A stopped Ollama service affects AI generation only.

## Docker note

The Docker configuration expects Ollama to run on the host by default. It does not automatically download models from the internet.


## TTS offline behavior

Piper and the selected voice require a one-time installation/download. After `.tts-venv` and `data/tts` are populated, speech generation does not require a cloud service. The bundled UI contains no remote TTS JavaScript dependency.
