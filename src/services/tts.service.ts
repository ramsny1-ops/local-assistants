import { env } from "../config/env.ts";

export interface SynthesizeSpeechInput {
  text: string;
  voice?: string;
  speed?: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export class TtsService {
  private readonly baseUrl = env.piperUrl.replace(/\/$/, "");

  private async request(path: string, init: RequestInit = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.piperTimeoutMs);
    try {
      return await fetch(`${this.baseUrl}${path}`, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  async status() {
    const started = performance.now();
    try {
      const response = await this.request("/info");
      if (!response.ok) throw new Error(`Piper returned HTTP ${response.status}`);
      const info = await response.json() as Record<string, unknown>;
      return {
        online: true,
        engine: "Piper",
        url: this.baseUrl,
        latencyMs: Math.round(performance.now() - started),
        info,
      };
    } catch (error) {
      return {
        online: false,
        engine: "Piper",
        url: this.baseUrl,
        latencyMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.message : "Piper is unavailable",
      };
    }
  }

  async voices() {
    const response = await this.request("/voices");
    if (!response.ok) throw new Error(`Unable to load Piper voices (HTTP ${response.status})`);
    const voices = await response.json() as Record<string, Record<string, unknown>>;
    return Object.entries(voices).map(([id, config]) => {
      const language = config.language as { name_english?: string } | undefined;
      const espeak = config.espeak as { voice?: string } | undefined;
      return {
        id,
        name: id,
        language: String(language?.name_english ?? espeak?.voice ?? "Unknown"),
        quality: String(config.quality ?? "local"),
        numSpeakers: Number(config.num_speakers ?? 1),
      };
    });
  }

  async synthesize(input: SynthesizeSpeechInput) {
    const text = input.text.trim();
    if (!text) throw new Error("Text is required for speech synthesis");

    const speed = clamp(Number(input.speed ?? 1), 0.5, 2);
    // Piper uses length_scale: lower values speak faster, higher values speak slower.
    const lengthScale = 1 / speed;
    const response = await this.request("/synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        voice: input.voice || env.piperVoice,
        length_scale: Number(lengthScale.toFixed(3)),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(detail || `Piper synthesis failed (HTTP ${response.status})`);
    }

    return Buffer.from(await response.arrayBuffer());
  }
}

export const ttsService = new TtsService();
