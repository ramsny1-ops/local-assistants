import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { HTTP } from "../constants/http.ts";
import { sendFailure } from "../utils/api-response.ts";

export const validateBody = (schema: ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    sendFailure(req, res, HTTP.UNPROCESSABLE_ENTITY, "VALIDATION_ERROR", "Request body validation failed", result.error.flatten());
    return;
  }
  req.body = result.data;
  next();
};
