import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { env } from "../config/env.ts";

mkdirSync(env.dataDir, { recursive: true });
mkdirSync(join(env.dataDir, "backups"), { recursive: true });
mkdirSync(join(env.dataDir, "logs"), { recursive: true });

export const databasePath = join(env.dataDir, "studio.sqlite");
export const db = new Database(databasePath, { create: true, strict: true });

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");
db.exec("PRAGMA busy_timeout = 5000;");
db.exec("PRAGMA synchronous = NORMAL;");
