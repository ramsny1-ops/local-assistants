import os from "node:os";
import process from "node:process";

export class SystemService {
  snapshot() {
    const memory = process.memoryUsage();
    const cpus = os.cpus();
    return {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      hostname: os.hostname(),
      uptimeSeconds: os.uptime(),
      cpu: {
        cores: cpus.length,
        model: cpus[0]?.model ?? "Unknown",
        loadAverage: os.loadavg(),
      },
      memory: {
        totalBytes: os.totalmem(),
        freeBytes: os.freemem(),
        usedBytes: os.totalmem() - os.freemem(),
        processRssBytes: memory.rss,
        processHeapUsedBytes: memory.heapUsed,
      },
      runtime: {
        name: typeof Bun !== "undefined" ? "Bun" : "JavaScript Runtime",
        version: typeof Bun !== "undefined" ? Bun.version : process.version,
        pid: process.pid,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

export const systemService = new SystemService();
