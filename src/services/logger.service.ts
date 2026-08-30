import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "../config/env.ts";
import { APP } from "../constants/app.ts";

const logPath = join(env.dataDir, "logs", "app.log");

type Level = "INFO" | "WARN" | "ERROR" | "TOOL" | "DEBUG";

export class LoggerService {
  write(level: Level, message: string, context: Record<string, unknown> = {}) {
    const line = JSON.stringify({ timestamp: new Date().toISOString(), level, message, ...context });
    appendFileSync(logPath, `${line}\n`, "utf8");
    if (env.nodeEnv !== "test") console.log(`[${level}] ${message}`);
  }

  read(limit = APP.MAX_LOG_LINES) {
    if (!existsSync(logPath)) return [];
    const lines = readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean).slice(-Math.max(1, Math.min(limit, 2000)));
    return lines.map((line) => {
      try { return JSON.parse(line); } catch { return { timestamp: "", level: "INFO", message: line }; }
    });
  }

  clear() {
    writeFileSync(logPath, "", "utf8");
  }
}

export const logger = new LoggerService();
