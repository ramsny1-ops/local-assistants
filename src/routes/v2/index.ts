import { Router } from "express";
import { HTTP } from "../../constants/http.ts";
import { APP, RESOURCE_TYPES, type ResourceType } from "../../constants/app.ts";
import { sendFailure, sendSuccess } from "../../utils/api-response.ts";
import { asyncHandler } from "../../utils/async-handler.ts";
import { systemService } from "../../services/system.service.ts";
import { databaseService } from "../../services/database.service.ts";
import { settingsService } from "../../services/settings.service.ts";
import { ollamaService } from "../../services/ollama.service.ts";
import { conversationService } from "../../services/conversation.service.ts";
import { resourceService } from "../../services/resource.service.ts";
import { workspaceService } from "../../services/workspace.service.ts";
import { commandService } from "../../services/command.service.ts";
import { ttsService } from "../../services/tts.service.ts";
import { logger } from "../../services/logger.service.ts";
import { db } from "../../db/database.ts";
import { validateBody } from "../../middlewares/validate.ts";
import { chatSchema, conversationCreateSchema, conversationRenameSchema, profileSchema, resourceSchema, settingsSchema, toolPermissionSchema, workspaceFileSchema, workspaceFolderSchema, confidenceReviewSchema, ttsSynthesizeSchema } from "../../interfaces/validation.ts";

export const apiV2 = Router();

apiV2.get("/health", (req, res) => sendSuccess(req, res, HTTP.OK, {
  status: "ok",
  app: APP.NAME,
  version: APP.VERSION,
  apiVersion: APP.API_VERSION,
  database: "ready",
  timestamp: new Date().toISOString(),
}));

apiV2.get("/bootstrap", asyncHandler(async (req, res) => {
  const [ollama, system] = await Promise.all([ollamaService.status(), Promise.resolve(systemService.snapshot())]);
  sendSuccess(req, res, HTTP.OK, {
    profile: settingsService.getProfile(),
    settings: settingsService.getAll(),
    system,
    database: databaseService.status(),
    ollama,
  });
}));

apiV2.get("/system", (req, res) => sendSuccess(req, res, HTTP.OK, systemService.snapshot()));
apiV2.get("/ollama/status", asyncHandler(async (req, res) => sendSuccess(req, res, HTTP.OK, await ollamaService.status())));
apiV2.get("/models", asyncHandler(async (req, res) => sendSuccess(req, res, HTTP.OK, await ollamaService.models())));

apiV2.get("/tts/status", asyncHandler(async (req, res) => sendSuccess(req, res, HTTP.OK, await ttsService.status())));
apiV2.get("/tts/voices", asyncHandler(async (req, res) => sendSuccess(req, res, HTTP.OK, await ttsService.voices())));
apiV2.post("/tts/synthesize", validateBody(ttsSynthesizeSchema), asyncHandler(async (req, res) => {
  const voice = req.body?.voice ? String(req.body.voice) : "";
  const audio = await ttsService.synthesize({
    text: String(req.body?.text ?? ""),
    speed: Number(req.body?.speed ?? 1),
    ...(voice ? { voice } : {}),
  });
  res.status(HTTP.OK);
  res.setHeader("Content-Type", "audio/wav");
  res.setHeader("Content-Length", String(audio.byteLength));
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-TTS-Engine", "Piper");
  res.send(audio);
}));

apiV2.get("/settings", (req, res) => sendSuccess(req, res, HTTP.OK, settingsService.getAll()));
apiV2.patch("/settings", validateBody(settingsSchema), (req, res) => sendSuccess(req, res, HTTP.OK, settingsService.setMany(req.body ?? {})));
apiV2.get("/profile", (req, res) => sendSuccess(req, res, HTTP.OK, settingsService.getProfile()));
apiV2.patch("/profile", validateBody(profileSchema), (req, res) => sendSuccess(req, res, HTTP.OK, settingsService.updateProfile(req.body ?? {})));

apiV2.get("/conversations", (req, res) => sendSuccess(req, res, HTTP.OK, conversationService.list()));
apiV2.post("/conversations", validateBody(conversationCreateSchema), (req, res) => sendSuccess(req, res, HTTP.CREATED, conversationService.create(req.body?.title, req.body?.model)));
apiV2.get("/conversations/:id", (req, res) => {
  const data = conversationService.get(req.params.id);
  return data ? sendSuccess(req, res, HTTP.OK, data) : sendFailure(req, res, HTTP.NOT_FOUND, "CONVERSATION_NOT_FOUND", "Conversation was not found");
});
apiV2.patch("/conversations/:id", validateBody(conversationRenameSchema), (req, res) => {
  const data = conversationService.rename(req.params.id, String(req.body?.title ?? "Untitled"));
  return data ? sendSuccess(req, res, HTTP.OK, data) : sendFailure(req, res, HTTP.NOT_FOUND, "CONVERSATION_NOT_FOUND", "Conversation was not found");
});
apiV2.delete("/conversations/:id", (req, res) => sendSuccess(req, res, HTTP.OK, { deleted: conversationService.delete(req.params.id) }));
apiV2.delete("/conversations", (req, res) => sendSuccess(req, res, HTTP.OK, { deleted: conversationService.deleteAll() }));
apiV2.get("/conversations/:id/export", (req, res) => {
  const data = conversationService.export(req.params.id);
  if (!data) return sendFailure(req, res, HTTP.NOT_FOUND, "CONVERSATION_NOT_FOUND", "Conversation was not found");
  res.setHeader("Content-Disposition", `attachment; filename=conversation-${req.params.id}.json`);
  res.type("application/json").send(JSON.stringify(data, null, 2));
});

apiV2.post("/chat", validateBody(chatSchema), asyncHandler(async (req, res) => {
  const { conversationId, model, messages, options, keepAlive } = req.body ?? {};
  if (!model || !Array.isArray(messages)) return sendFailure(req, res, HTTP.BAD_REQUEST, "INVALID_CHAT_REQUEST", "model and messages are required");
  const conversation = conversationId ? conversationService.get(conversationId) : conversationService.create(String(messages.at(-1)?.content ?? "New conversation").slice(0, 60), model);
  if (!conversation) return sendFailure(req, res, HTTP.NOT_FOUND, "CONVERSATION_NOT_FOUND", "Conversation was not found");
  const id = String((conversation as any).id);
  const lastUser = [...messages].reverse().find((message: any) => message.role === "user");
  if (lastUser) conversationService.addMessage(id, "user", String(lastUser.content));
  res.status(HTTP.OK);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  const controller = new AbortController();
  req.on("aborted", () => controller.abort());
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  const started = performance.now();
  let assistant = "";
  let final: Record<string, unknown> = {};
  try {
    final = await ollamaService.chatStream({ model, messages, options, keep_alive: keepAlive }, (line) => {
      const message = line.message as { content?: string; thinking?: string } | undefined;
      if (message?.content) assistant += message.content;
      res.write(`${JSON.stringify({ type: "ollama", ...line })}\n`);
    }, controller.signal);
    const responseMs = Math.round(performance.now() - started);
    conversationService.addMessage(id, "assistant", assistant, {
      promptTokens: Number(final.prompt_eval_count ?? 0),
      responseTokens: Number(final.eval_count ?? 0),
      responseMs,
    });
    res.write(`${JSON.stringify({ type: "studio.done", conversationId: id, responseMs, promptTokens: Number(final.prompt_eval_count ?? 0), responseTokens: Number(final.eval_count ?? 0) })}\n`);
  } catch (error) {
    res.write(`${JSON.stringify({ type: "studio.error", message: error instanceof Error ? error.message : "Chat failed" })}\n`);
  } finally {
    res.end();
  }
}));


apiV2.post("/reviews/confidence", validateBody(confidenceReviewSchema), asyncHandler(async (req, res) => {
  const { model, question, answer } = req.body;
  const schema = {
    type: "object",
    properties: {
      score: { type: "number", minimum: 0, maximum: 10 },
      rationale: { type: "string" },
      uncertainties: { type: "array", items: { type: "string" } }
    },
    required: ["score", "rationale", "uncertainties"]
  };
  const review = await ollamaService.chatOnce({
    model,
    think: false,
    format: schema,
    options: { temperature: 0.1, num_predict: 512 },
    messages: [
      { role: "system", content: "Evaluate the assistant answer conservatively. Return only the requested JSON. The score is self-assessed confidence, not verified truth." },
      { role: "user", content: `Question:
${question}

Answer:
${answer}` }
    ]
  });
  const content = (review.message as { content?: string } | undefined)?.content ?? "{}";
  let parsed: unknown;
  try { parsed = JSON.parse(content); } catch { parsed = { score: 0, rationale: content, uncertainties: ["Model did not return valid JSON"] }; }
  sendSuccess(req, res, HTTP.OK, parsed);
}));

apiV2.get("/workspace", (req, res) => sendSuccess(req, res, HTTP.OK, workspaceService.list(String(req.query.path ?? ""))));
apiV2.get("/workspace/file", (req, res) => sendSuccess(req, res, HTTP.OK, workspaceService.read(String(req.query.path ?? ""))));
apiV2.put("/workspace/file", validateBody(workspaceFileSchema), (req, res) => sendSuccess(req, res, HTTP.OK, workspaceService.write(String(req.body?.path ?? ""), String(req.body?.content ?? ""))));
apiV2.post("/workspace/folder", validateBody(workspaceFolderSchema), (req, res) => sendSuccess(req, res, HTTP.CREATED, workspaceService.createFolder(String(req.body?.path ?? ""))));
apiV2.delete("/workspace", (req, res) => sendSuccess(req, res, HTTP.OK, workspaceService.delete(String(req.query.path ?? ""))));
apiV2.get("/workspace/search", (req, res) => sendSuccess(req, res, HTTP.OK, workspaceService.search(String(req.query.q ?? ""))));

apiV2.get("/resources/:type", (req, res) => {
  const type = req.params.type as ResourceType;
  if (!RESOURCE_TYPES.includes(type)) return sendFailure(req, res, HTTP.NOT_FOUND, "RESOURCE_TYPE_NOT_FOUND", "Unsupported resource type");
  return sendSuccess(req, res, HTTP.OK, resourceService.list(type));
});
apiV2.post("/resources/:type", validateBody(resourceSchema), (req, res) => {
  const type = req.params.type as ResourceType;
  if (!RESOURCE_TYPES.includes(type)) return sendFailure(req, res, HTTP.NOT_FOUND, "RESOURCE_TYPE_NOT_FOUND", "Unsupported resource type");
  return sendSuccess(req, res, HTTP.CREATED, resourceService.create(type, req.body));
});
apiV2.patch("/resources/:type/:id", (req, res) => {
  const data = resourceService.update(req.params.id, req.body);
  return data ? sendSuccess(req, res, HTTP.OK, data) : sendFailure(req, res, HTTP.NOT_FOUND, "RESOURCE_NOT_FOUND", "Resource was not found");
});
apiV2.delete("/resources/:type/:id", (req, res) => sendSuccess(req, res, HTTP.OK, { deleted: resourceService.delete(req.params.id) }));

apiV2.get("/database", (req, res) => sendSuccess(req, res, HTTP.OK, databaseService.status()));
apiV2.post("/database/optimize", (req, res) => sendSuccess(req, res, HTTP.OK, databaseService.optimize()));
apiV2.post("/database/vacuum", (req, res) => sendSuccess(req, res, HTTP.OK, databaseService.vacuum()));
apiV2.post("/database/backup", (req, res) => sendSuccess(req, res, HTTP.CREATED, databaseService.backup()));
apiV2.post("/database/reset", (req, res) => sendSuccess(req, res, HTTP.OK, databaseService.resetStudioData()));

apiV2.get("/logs", (req, res) => sendSuccess(req, res, HTTP.OK, logger.read(Number(req.query.limit ?? APP.MAX_LOG_LINES))));
apiV2.delete("/logs", (req, res) => { logger.clear(); return sendSuccess(req, res, HTTP.OK, { cleared: true }); });

apiV2.get("/commands", (req, res) => sendSuccess(req, res, HTTP.OK, commandService.list()));
apiV2.post("/commands/:id/run", asyncHandler(async (req, res) => sendSuccess(req, res, HTTP.OK, await commandService.run(req.params.id))));

apiV2.get("/tools", (req, res) => {
  const rows = db.query(`SELECT tool_id AS id, permission, updated_at AS updatedAt FROM tool_permissions ORDER BY tool_id`).all();
  return sendSuccess(req, res, HTTP.OK, rows);
});
apiV2.patch("/tools/:id", validateBody(toolPermissionSchema), (req, res) => {
  const permission = String(req.body?.permission ?? "ask");
  if (!["allow","ask","deny"].includes(permission)) return sendFailure(req, res, HTTP.BAD_REQUEST, "INVALID_PERMISSION", "permission must be allow, ask or deny");
  db.query(`INSERT INTO tool_permissions(tool_id,permission,updated_at) VALUES(?,?,?) ON CONFLICT(tool_id) DO UPDATE SET permission=excluded.permission, updated_at=excluded.updated_at`).run(req.params.id, permission, new Date().toISOString());
  return sendSuccess(req, res, HTTP.OK, { id: req.params.id, permission });
});

apiV2.get("/docs", (req, res) => sendSuccess(req, res, HTTP.OK, {
  apiVersion: APP.API_VERSION,
  basePath: "/api/v2",
  groups: ["health","bootstrap","system","ollama","models","tts","chat","conversations","workspace","resources","database","logs","commands","tools","settings","profile"],
  documentation: ["README.md","docs/API.md","docs/ARCHITECTURE.md","docs/SECURITY.md","docs/DATABASE.md","docs/OFFLINE-FIRST.md","docs/TROUBLESHOOTING.md","docs/TTS.md"],
}));
