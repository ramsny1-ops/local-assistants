import { db } from "../db/database.ts";
import type { StudioProfile } from "../interfaces/resources.ts";

export class SettingsService {
  getAll() {
    const rows = db.query(`SELECT key, value FROM app_settings ORDER BY key`).all() as Array<{ key: string; value: string }>;
    return Object.fromEntries(rows.map((row) => [row.key, JSON.parse(row.value)]));
  }

  get<T>(key: string, fallback: T): T {
    const row = db.query(`SELECT value FROM app_settings WHERE key = ?`).get(key) as { value: string } | null;
    return row ? JSON.parse(row.value) as T : fallback;
  }

  setMany(values: Record<string, unknown>) {
    const now = new Date().toISOString();
    const statement = db.query(`
      INSERT INTO app_settings(key, value, updated_at) VALUES(?,?,?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    `);
    db.transaction(() => {
      for (const [key, value] of Object.entries(values)) statement.run(key, JSON.stringify(value), now);
    })();
    return this.getAll();
  }

  getProfile(): StudioProfile {
    const row = db.query(`SELECT name, role, github_url, image_data FROM profile WHERE id=1`).get() as {
      name: string; role: string; github_url: string; image_data: string;
    };
    return {
      name: row.name,
      role: row.role,
      githubUrl: row.github_url,
      imageData: row.image_data,
    };
  }

  updateProfile(patch: Partial<StudioProfile>) {
    const current = this.getProfile();
    const next = { ...current, ...patch };
    db.query(`UPDATE profile SET name=?, role=?, github_url=?, image_data=?, updated_at=? WHERE id=1`).run(
      next.name, next.role, next.githubUrl, next.imageData, new Date().toISOString(),
    );
    return this.getProfile();
  }
}

export const settingsService = new SettingsService();
