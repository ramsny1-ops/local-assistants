# Local Text-to-Speech

Awesome Local AI Studio v2.3 adds an optional local text-to-speech pipeline for assistant responses.

## Design goals

- local-only speech generation
- no cloud TTS API or API key
- small CPU-friendly neural engine
- voice selection
- adjustable speed, pitch and volume
- play, pause and stop controls
- automatic speech for completed assistant replies
- manual Speak action on any saved assistant message
- graceful degradation when TTS is not running

## Engine

The integration targets Piper, a fast local neural TTS engine. Piper runs as a separate localhost service and loads the selected ONNX voice once, which avoids reloading the model for every assistant response.

Default endpoint:

```text
http://127.0.0.1:5000
```

Default voice:

```text
en_US-lessac-medium
```

The voice model is intentionally not bundled in this repository. Run the installation script once while online to install Piper and download the selected voice. Normal synthesis is then local.

## Install

From the project root:

```bash
bash scripts/install-piper.sh
```

The script creates:

```text
.tts-venv/
data/tts/
```

and downloads the configured voice into `data/tts`.

Start Piper:

```bash
bash scripts/start-piper.sh
```

Check status:

```bash
bash scripts/check-tts.sh
```

Then run the studio normally:

```bash
bun run dev
```

## Environment

```env
PIPER_URL=http://127.0.0.1:5000
PIPER_VOICE=en_US-lessac-medium
PIPER_TIMEOUT_MS=20000
```

Piper is intentionally bound to localhost by the supplied start script. Devices on your LAN may use the Studio API if you expose the Studio itself, but Piper does not need to be exposed directly.

## API

### Status

```http
GET /api/v2/tts/status
```

Example response data:

```json
{
  "online": true,
  "engine": "Piper",
  "url": "http://127.0.0.1:5000",
  "latencyMs": 8,
  "info": {
    "voice": {
      "name": "en_US-lessac-medium"
    }
  }
}
```

### Voices

```http
GET /api/v2/tts/voices
```

The Studio asks Piper for locally downloaded voices and presents them in the Voice settings modal.

### Synthesize

```http
POST /api/v2/tts/synthesize
Content-Type: application/json
```

```json
{
  "text": "The build completed successfully.",
  "voice": "en_US-lessac-medium",
  "speed": 1.0
}
```

The response body is `audio/wav`.

Speed is exposed as an intuitive multiplier from `0.5x` to `2.0x`. The backend converts it to Piper's inverse `length_scale` value.

## Pitch and volume

Pitch and volume are playback controls rather than model-generation parameters.

- Speed is generated server-side by Piper.
- Pitch is applied with `AudioBufferSourceNode.detune` in semitones.
- Volume is applied with a Web Audio `GainNode`.

Separating generation speed from playback pitch prevents the common problem where changing playback speed also changes the voice pitch.

## Pause and resume

Web Audio buffer sources cannot be paused and resumed directly. The Studio implements pause by recording the current playback offset, stopping the source, and creating a new source from that offset when Play is pressed again.

## Markdown handling

Before speech synthesis, the frontend converts assistant Markdown to speakable text.

Fenced code blocks are replaced with a short `Code block omitted` phrase so Piper does not read large source listings character-by-character. Inline code is preserved as text.

## Auto-speak

Open **Voice** from the sidebar or Chat toolbar and enable:

```text
Automatically speak assistant replies
```

The setting is persisted in SQLite through the existing `/api/v2/settings` endpoint.

Stored keys:

```text
tts.autoSpeak
tts.voice
tts.speed
tts.pitch
tts.volume
```

## Running Piper with systemd

If you want Piper available after boot, create a separate service from the Studio. Keeping the two services independent means the Studio remains usable when speech is stopped.

Example:

```ini
[Unit]
Description=Piper Local TTS
After=network.target

[Service]
Type=simple
User=YOUR_USER
WorkingDirectory=/absolute/path/to/awesome-local-ai-studio-v2.3
ExecStart=/absolute/path/to/awesome-local-ai-studio-v2.3/scripts/start-piper.sh
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
```

The Studio should still start independently. If Piper is offline, Voice settings display the offline state and chat continues normally.

## Security boundary

The browser never connects directly to Piper. It requests speech from the Studio's own `/api/v2/tts/synthesize` route. The backend then talks to the localhost Piper service.

This keeps the speech engine private and avoids adding Piper CORS exposure to your LAN.
