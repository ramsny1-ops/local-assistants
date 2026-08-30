import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { join } from "node:path";
import { env, baseRoute } from "./config/env.ts";
import { requestId } from "./middlewares/request-id.ts";
import { requestLogger } from "./middlewares/request-logger.ts";
import { notFound } from "./middlewares/not-found.ts";
import { errorHandler } from "./middlewares/error-handler.ts";
import { apiV2 } from "./routes/v2/index.ts";
import { sendFailure } from "./utils/api-response.ts";
import { HTTP } from "./constants/http.ts";
import { settingsService } from "./services/settings.service.ts";

export const app = express();
app.disable("x-powered-by");
app.use(requestId);
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}));
app.use(cors({ origin: (origin, callback) => {
  if (!origin || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return callback(null, true);
  const mode = settingsService.get("network.mode", "local-only");
  const privateLan = /^https?:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)[^/]*(?::\d+)?$/.test(origin);
  if (mode === "lan" && privateLan) return callback(null, true);
  return callback(new Error("Origin is not allowed by the configured CORS policy"));
} }));
app.use(compression({ filter: (req, res) => (req.path.endsWith("/chat") || req.path.endsWith("/tts/synthesize")) ? false : compression.filter(req, res) }));
app.use(express.json({ limit: env.requestBodyLimit }));
app.use(express.urlencoded({ extended: false, limit: env.requestBodyLimit }));
app.use(rateLimit({ windowMs: env.rateLimitWindowMs, limit: env.rateLimitMax, standardHeaders: "draft-8", legacyHeaders: false }));
app.use(requestLogger);
app.use(baseRoute, apiV2);
app.use(baseRoute, (req, res) => sendFailure(req, res, HTTP.NOT_FOUND, "API_ROUTE_NOT_FOUND", `No API v2 route matches ${req.method} ${req.originalUrl}`));
app.use(express.static(join(process.cwd(), "public"), { maxAge: env.nodeEnv === "production" ? "1h" : 0 }));
app.get("/*splat", (_req, res) => res.sendFile(join(process.cwd(), "public", "index.html")));
app.use(notFound);
app.use(errorHandler);
