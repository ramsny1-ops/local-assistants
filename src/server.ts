import { app } from "./app.ts";
import { env } from "./config/env.ts";
import { migrate } from "./db/migrations.ts";
import { settingsService } from "./services/settings.service.ts";
import { logger } from "./services/logger.service.ts";
import { db } from "./db/database.ts";

migrate();
if (settingsService.get("database.autoOptimize", true)) db.exec("PRAGMA optimize;");
const host = String(settingsService.get("network.host", env.host));
const port = Number(settingsService.get("network.port", env.port));

const server = app.listen(port, host, () => {
  logger.write("INFO", "Studio server started", { host, port, apiVersion: "v2" });
  console.log(`\nAwesome Local AI Studio\nhttp://${host}:${port}\nAPI: http://${host}:${port}/api/v2/health\n`);
});

const shutdown = (signal: string) => {
  logger.write("INFO", "Graceful shutdown requested", { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
