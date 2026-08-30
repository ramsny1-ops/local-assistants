import { randomUUID } from "node:crypto";
import { db } from "../db/database.ts";

export class ConversationService {
  list() {
    return db.query(`SELECT id,title,model,created_at AS createdAt,updated_at AS updatedAt FROM conversations ORDER BY updated_at DESC`).all();
  }

  create(title = "New conversation", model = "") {
    const id = randomUUID();
    const now = new Date().toISOString();
    db.query(`INSERT INTO conversations(id,title,model,created_at,updated_at) VALUES(?,?,?,?,?)`).run(id, title, model, now, now);
    return this.get(id);
  }

  get(id: string) {
    const conversation = db.query(`SELECT id,title,model,created_at AS createdAt,updated_at AS updatedAt FROM conversations WHERE id=?`).get(id);
    if (!conversation) return null;
    const messages = db.query(`SELECT id,role,content,prompt_tokens AS promptTokens,response_tokens AS responseTokens,response_ms AS responseMs,created_at AS createdAt FROM messages WHERE conversation_id=? ORDER BY created_at`).all(id);
    return { ...conversation as Record<string, unknown>, messages };
  }

  rename(id: string, title: string) {
    db.query(`UPDATE conversations SET title=?, updated_at=? WHERE id=?`).run(title, new Date().toISOString(), id);
    return this.get(id);
  }

  addMessage(conversationId: string, role: string, content: string, metrics: { promptTokens?: number; responseTokens?: number; responseMs?: number } = {}) {
    const id = randomUUID();
    const now = new Date().toISOString();
    db.query(`INSERT INTO messages(id,conversation_id,role,content,prompt_tokens,response_tokens,response_ms,created_at) VALUES(?,?,?,?,?,?,?,?)`).run(
      id, conversationId, role, content, metrics.promptTokens ?? 0, metrics.responseTokens ?? 0, metrics.responseMs ?? 0, now,
    );
    db.query(`UPDATE conversations SET updated_at=? WHERE id=?`).run(now, conversationId);
    return { id, conversationId, role, content, createdAt: now, ...metrics };
  }

  delete(id: string) {
    return db.query(`DELETE FROM conversations WHERE id=?`).run(id).changes > 0;
  }

  deleteAll() {
    return db.query(`DELETE FROM conversations`).run().changes;
  }

  export(id: string) {
    return this.get(id);
  }
}

export const conversationService = new ConversationService();
