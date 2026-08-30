import type { Request, Response } from "express";
import type { ApiFailure, ApiSuccess } from "../interfaces/api.ts";
import { APP } from "../constants/app.ts";

const meta = (req: Request) => ({
  requestId: String(req.headers["x-request-id"] ?? "unknown"),
  timestamp: new Date().toISOString(),
  apiVersion: APP.API_VERSION,
});

export function sendSuccess<T>(req: Request, res: Response, status: number, data: T) {
  const payload: ApiSuccess<T> = { success: true, data, meta: meta(req) };
  return res.status(status).json(payload);
}

export function sendFailure(
  req: Request,
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  const error: ApiFailure["error"] = { code, message };
  if (details !== undefined) error.details = details;
  const payload: ApiFailure = { success: false, error, meta: meta(req) };
  return res.status(status).json(payload);
}
