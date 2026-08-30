import { db } from "./database.ts";
import { env } from "../config/env.ts";

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT 'Developer',
      role TEXT NOT NULL DEFAULT 'Software Developer',
      bio TEXT NOT NULL DEFAULT '',
      github_url TEXT NOT NULL DEFAULT '',
      tech_stack TEXT NOT NULL DEFAULT '[]',
      image_data TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('system','user','assistant','tool')),
      content TEXT NOT NULL,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      response_tokens INTEGER NOT NULL DEFAULT 0,
      response_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_resources_type ON resources(type, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);

    CREATE TABLE IF NOT EXISTS tool_permissions (
      tool_id TEXT PRIMARY KEY,
      permission TEXT NOT NULL CHECK(permission IN ('allow','ask','deny')),
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  db.query(`INSERT OR IGNORE INTO profile(id, updated_at) VALUES(1, ?)`).run(now);

  const defaults: Record<string, unknown> = {
    "appearance.theme": "graphite",
    "appearance.codeTheme": "midnight",
    "appearance.codeFont": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    "appearance.codeFontSize": 14,
    "appearance.lineHeight": 1.6,
    "appearance.animationSpeed": 1,
    "model.profile": "heavy",
    "model.default": "",
    "generation.heavy": { temperature: 0.2, top_p: 0.9, top_k: 40, num_ctx: 32768, num_predict: 8192, repeat_penalty: 1.1, keepAlive: "30m" },
    "generation.balanced": { temperature: 0.3, top_p: 0.9, top_k: 40, num_ctx: 16384, num_predict: 4096, repeat_penalty: 1.1, keepAlive: "15m", think: false },
    "generation.fast": { temperature: 0.2, top_p: 0.85, top_k: 30, num_ctx: 8192, num_predict: 2048, repeat_penalty: 1.05, keepAlive: "5m", think: false },
    "network.host": env.host,
    "network.port": env.port,
    "network.mode": "local-only",
    "network.ollamaUrl": env.ollamaUrl,
    "database.autoOptimize": true
  };

  const insert = db.query(`INSERT OR IGNORE INTO app_settings(key, value, updated_at) VALUES(?,?,?)`);
  db.transaction(() => {
    for (const [key, value] of Object.entries(defaults)) insert.run(key, JSON.stringify(value), now);
  })();

  const toolDefaults: Record<string, "allow" | "ask" | "deny"> = {
    "workspace.list": "allow",
    "workspace.read": "allow",
    "workspace.search": "allow",
    "workspace.write": "ask",
    "workspace.create": "ask",
    "workspace.delete": "deny",
    "command.safe": "ask",
    "network.external": "deny"
  };
  const toolInsert = db.query(`INSERT OR IGNORE INTO tool_permissions(tool_id, permission, updated_at) VALUES(?,?,?)`);
  db.transaction(() => {
    for (const [id, permission] of Object.entries(toolDefaults)) toolInsert.run(id, permission, now);
  })();
}
