import type { ErrorRequestHandler } from "express";
import { HTTP } from "../constants/http.ts";
import { sendFailure } from "../utils/api-response.ts";
import { logger } from "../services/logger.service.ts";

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const message = error instanceof Error ? error.message : "Unexpected server error";
  logger.write("ERROR", message, { path: req.path, requestId: req.headers["x-request-id"] });
  if (res.headersSent) return;
  sendFailure(req, res, HTTP.INTERNAL_ERROR, "INTERNAL_ERROR", message);
};
