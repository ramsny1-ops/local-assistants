import type { RequestHandler } from "express";
import { logger } from "../services/logger.service.ts";

export const requestLogger: RequestHandler = (req, res, next) => {
  const started = performance.now();
  res.on("finish", () => {
    logger.write("INFO", "HTTP request", {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Math.round(performance.now() - started),
      requestId: req.headers["x-request-id"],
    });
  });
  next();
};
