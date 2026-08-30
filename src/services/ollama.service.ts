import { settingsService } from "./settings.service.ts";
import { logger } from "./logger.service.ts";

function timeoutSignal(ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

function sanitizePayload(payload: Record<string, unknown>, stream: boolean) {
  const result: Record<string, unknown> = { ...payload, stream };
  for (const key of Object.keys(result)) {
    if (result[key] === undefined || result[key] === null || result[key] === false || result[key] === "") delete result[key];
  }
  return result;
}

function compatibilityPayload(payload: Record<string, unknown>, stream: boolean) {
  return {
    model: payload.model,
    messages: payload.messages,
    stream,
  };
}

async function errorText(response: Response) {
  try { return (await response.text()).trim(); }
  catch { return ""; }
}

export class OllamaService {
  private url() {
    return String(settingsService.get("network.ollamaUrl", "http://127.0.0.1:11434")).replace(/\/$/, "");
  }

  async status() {
    const timer = timeoutSignal(1800);
    const started = performance.now();
    try {
      const response = await fetch(`${this.url()}/api/tags`, { signal: timer.signal });
      const data = response.ok ? await response.json() as { models?: unknown[] } : { models: [] };
      return { online: response.ok, responseMs: Math.round(performance.now() - started), modelCount: data.models?.length ?? 0, url: this.url() };
    } catch (error) {
      return { online: false, responseMs: Math.round(performance.now() - started), modelCount: 0, url: this.url(), error: error instanceof Error ? error.message : "Unknown error" };
    } finally {
      timer.done();
    }
  }

  async models() {
    const response = await fetch(`${this.url()}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error(`Ollama returned ${response.status}: ${await errorText(response)}`);
    return response.json() as Promise<{ models: Array<Record<string, unknown>> }>;
  }

  async chatOnce(payload: Record<string, unknown>) {
    const primary = sanitizePayload(payload, false);
    let response = await fetch(`${this.url()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(primary),
      signal: AbortSignal.timeout(20_000),
    });

    if (response.status === 400) {
      const firstError = await errorText(response);
      logger.write("WARN", "Ollama rejected optional chat fields; retrying compatibility payload", { status: 400, ollamaError: firstError });
      response = await fetch(`${this.url()}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(compatibilityPayload(payload, false)),
        signal: AbortSignal.timeout(20_000),
      });
    }

    if (!response.ok) throw new Error(`Ollama review failed with ${response.status}: ${await errorText(response)}`);
    return response.json() as Promise<Record<string, unknown>>;
  }

  async chatStream(payload: Record<string, unknown>, onLine: (line: Record<string, unknown>) => void, signal?: AbortSignal) {
    const send = (body: Record<string, unknown>) => fetch(`${this.url()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });

    let response = await send(sanitizePayload(payload, true));
    if (response.status === 400) {
      const firstError = await errorText(response);
      logger.write("WARN", "Ollama returned 400 for configured generation options; retrying minimal compatible chat payload", { status: 400, ollamaError: firstError });
      response = await send(compatibilityPayload(payload, true));
    }

    if (!response.ok || !response.body) {
      const detail = await errorText(response);
      throw new Error(`Ollama chat failed with ${response.status}${detail ? `: ${detail}` : ""}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let final: Record<string, unknown> = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as Record<string, unknown>;
        final = parsed;
        onLine(parsed);
      }
    }

    if (buffer.trim()) {
      final = JSON.parse(buffer) as Record<string, unknown>;
      onLine(final);
    }
    return final;
  }
}

export const ollamaService = new OllamaService();
