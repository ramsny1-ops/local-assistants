import { resolve } from "node:path";
import { APP } from "../constants/app.ts";

const numberFromEnv = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  host: process.env.HOST ?? APP.DEFAULT_HOST,
  port: numberFromEnv(process.env.PORT, APP.DEFAULT_PORT),
  ollamaUrl: process.env.OLLAMA_URL ?? APP.DEFAULT_OLLAMA_URL,
  piperUrl: process.env.PIPER_URL ?? "http://127.0.0.1:5000",
  piperVoice: process.env.PIPER_VOICE ?? "en_US-lessac-medium",
  piperTimeoutMs: numberFromEnv(process.env.PIPER_TIMEOUT_MS, 20_000),
  apiPrefix: process.env.API_PREFIX ?? "/api",
  apiVersion: APP.API_VERSION,
  requestBodyLimit: process.env.REQUEST_BODY_LIMIT ?? "4mb",
  rateLimitWindowMs: numberFromEnv(process.env.RATE_LIMIT_WINDOW_MS, 900_000),
  rateLimitMax: numberFromEnv(process.env.RATE_LIMIT_MAX, 300),
  dataDir: resolve(process.cwd(), process.env.DATA_DIR ?? "./data"),
  workspaceDir: resolve(process.cwd(), process.env.WORKSPACE_DIR ?? "./workspace"),
  logLevel: process.env.LOG_LEVEL ?? "info",
} as const;

export const baseRoute = `${env.apiPrefix}/${env.apiVersion}`;
