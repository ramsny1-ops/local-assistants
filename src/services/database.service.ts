import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { db, databasePath } from "../db/database.ts";
import { env } from "../config/env.ts";
import { migrate } from "../db/migrations.ts";

export class DatabaseService {
  status() {
    const pageCount = Number((db.query(`PRAGMA page_count`).get() as { page_count: number }).page_count);
    const pageSize = Number((db.query(`PRAGMA page_size`).get() as { page_size: number }).page_size);
    return {
      engine: "SQLite",
      path: databasePath,
      filename: basename(databasePath),
      bytes: statSync(databasePath).size,
      pageCount,
      pageSize,
      journalMode: (db.query(`PRAGMA journal_mode`).get() as Record<string, string>).journal_mode,
      foreignKeys: Boolean((db.query(`PRAGMA foreign_keys`).get() as { foreign_keys: number }).foreign_keys),
    };
  }

  optimize() {
    db.exec("PRAGMA optimize;");
    return this.status();
  }

  vacuum() {
    db.exec("VACUUM;");
    return this.status();
  }

  backup() {
    const backupDir = join(env.dataDir, "backups");
    mkdirSync(backupDir, { recursive: true });
    const safeTimestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const output = join(backupDir, `studio-${safeTimestamp}.sqlite`);
    db.exec("PRAGMA wal_checkpoint(FULL);");
    copyFileSync(databasePath, output);
    return { path: output, bytes: statSync(output).size, createdAt: new Date().toISOString() };
  }

  resetStudioData() {
    db.transaction(() => {
      db.exec("DELETE FROM messages; DELETE FROM conversations; DELETE FROM resources; DELETE FROM app_settings; DELETE FROM tool_permissions; DELETE FROM profile;");
    })();
    migrate();
    return { reset: true, workspacePreserved: true, database: this.status() };
  }
}

export const databaseService = new DatabaseService();
