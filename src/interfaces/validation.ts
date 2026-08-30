import { z } from "zod";

export const conversationCreateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  model: z.string().trim().max(200).optional(),
}).strict();

export const conversationRenameSchema = z.object({ title: z.string().trim().min(1).max(120) }).strict();

export const resourceSchema = z.object({
  title: z.string().trim().min(1).max(180),
  body: z.string().max(200_000).optional(),
  status: z.string().trim().min(1).max(40).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
}).strict();

export const profileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  role: z.string().trim().max(120).optional(),
  githubUrl: z.string().max(500).optional(),
  imageData: z.string().max(2_500_000).optional(),
}).strict();

export const settingsSchema = z.record(z.string().min(1).max(120), z.unknown());

export const workspaceFileSchema = z.object({
  path: z.string().trim().min(1).max(500),
  content: z.string().max(2_000_000),
}).strict();

export const workspaceFolderSchema = z.object({ path: z.string().trim().min(1).max(500) }).strict();

export const toolPermissionSchema = z.object({ permission: z.enum(["allow", "ask", "deny"]) }).strict();

export const chatSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  model: z.string().trim().min(1).max(200),
  messages: z.array(z.object({
    role: z.enum(["system", "user", "assistant", "tool"]),
    content: z.string().max(500_000),
  }).passthrough()).min(1).max(400),
  options: z.object({
    temperature: z.number().min(0).max(2).optional(),
    top_p: z.number().min(0).max(1).optional(),
    top_k: z.number().int().min(1).max(200).optional(),
    num_ctx: z.number().int().min(1024).max(262144).optional(),
    num_predict: z.number().int().min(1).max(65536).optional(),
    repeat_penalty: z.number().min(0.5).max(2).optional(),
    seed: z.number().int().optional(),
  }).strict().optional(),
  keepAlive: z.string().max(30).optional(),
  think: z.boolean().optional(),
}).strict();

export const confidenceReviewSchema = z.object({
  model: z.string().trim().min(1).max(200),
  question: z.string().max(100_000),
  answer: z.string().min(1).max(300_000),
}).strict();

export const ttsSynthesizeSchema = z.object({
  text: z.string().trim().min(1).max(20_000),
  voice: z.string().trim().min(1).max(180).optional(),
  speed: z.number().min(0.5).max(2).optional(),
}).strict();
