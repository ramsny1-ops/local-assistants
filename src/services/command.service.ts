import { spawn } from "node:child_process";
import { env } from "../config/env.ts";

const COMMANDS = {
  "bun-version": { label: "Bun version", command: "bun", args: ["--version"] },
  "node-version": { label: "Node version", command: "node", args: ["--version"] },
  "git-version": { label: "Git version", command: "git", args: ["--version"] },
  "git-status": { label: "Git status", command: "git", args: ["status", "--short"] },
  "ollama-version": { label: "Ollama version", command: "ollama", args: ["--version"] },
  "ollama-list": { label: "Ollama models", command: "ollama", args: ["list"] },
} as const;

export class CommandService {
  list() { return Object.entries(COMMANDS).map(([id, value]) => ({ id, ...value })); }

  run(id: string) {
    const spec = COMMANDS[id as keyof typeof COMMANDS];
    if (!spec) throw new Error("Command is not in the safe allowlist");
    return new Promise<{ id: string; stdout: string; stderr: string; exitCode: number | null; durationMs: number }>((resolve) => {
      const started = performance.now();
      const child = spawn(spec.command, [...spec.args], { cwd: env.workspaceDir, shell: false, env: process.env });
      let stdout = ""; let stderr = "";
      child.stdout.on("data", (chunk) => { stdout += String(chunk).slice(0, 100_000); });
      child.stderr.on("data", (chunk) => { stderr += String(chunk).slice(0, 100_000); });
      child.on("error", (error) => resolve({ id, stdout, stderr: `${stderr}${error.message}`, exitCode: null, durationMs: Math.round(performance.now() - started) }));
      child.on("close", (exitCode) => resolve({ id, stdout, stderr, exitCode, durationMs: Math.round(performance.now() - started) }));
      setTimeout(() => child.kill("SIGTERM"), 15_000).unref();
    });
  }
}

export const commandService = new CommandService();
