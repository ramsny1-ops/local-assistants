import { randomUUID } from "node:crypto";
import { db } from "../db/database.ts";
import type { ResourceType } from "../constants/app.ts";

export class ResourceService {
  list(type: ResourceType) {
    const rows = db.query(`SELECT id,type,title,body,status,metadata,created_at AS createdAt,updated_at AS updatedAt FROM resources WHERE type=? ORDER BY updated_at DESC`).all(type) as Array<Record<string, unknown> & { metadata: string }>;
    return rows.map((row) => ({ ...row, metadata: JSON.parse(row.metadata) }));
  }

  create(type: ResourceType, input: { title: string; body?: string; status?: string; metadata?: Record<string, unknown> }) {
    const id = randomUUID();
    const now = new Date().toISOString();
    db.query(`INSERT INTO resources(id,type,title,body,status,metadata,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)`).run(
      id, type, input.title, input.body ?? "", input.status ?? "active", JSON.stringify(input.metadata ?? {}), now, now,
    );
    return this.get(id);
  }

  get(id: string) {
    const row = db.query(`SELECT id,type,title,body,status,metadata,created_at AS createdAt,updated_at AS updatedAt FROM resources WHERE id=?`).get(id) as (Record<string, unknown> & { metadata: string }) | null;
    return row ? { ...row, metadata: JSON.parse(row.metadata) } : null;
  }

  update(id: string, patch: { title?: string; body?: string; status?: string; metadata?: Record<string, unknown> }) {
    const current = this.get(id) as any;
    if (!current) return null;
    db.query(`UPDATE resources SET title=?,body=?,status=?,metadata=?,updated_at=? WHERE id=?`).run(
      patch.title ?? current.title,
      patch.body ?? current.body,
      patch.status ?? current.status,
      JSON.stringify(patch.metadata ?? current.metadata),
      new Date().toISOString(),
      id,
    );
    return this.get(id);
  }

  delete(id: string) {
    return db.query(`DELETE FROM resources WHERE id=?`).run(id).changes > 0;
  }
}

export const resourceService = new ResourceService();
