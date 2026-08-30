import type { RequestHandler } from "express";
import { HTTP } from "../constants/http.ts";
import { sendFailure } from "../utils/api-response.ts";

export const notFound: RequestHandler = (req, res) => {
  sendFailure(req, res, HTTP.NOT_FOUND, "ROUTE_NOT_FOUND", `No route matches ${req.method} ${req.originalUrl}`);
};
