import type { NextFunction, Request, Response } from "express";
import { ensureRequestId } from "../utils/request-id";

/** Gives every request an id (`req.id`, `X-Request-Id` response header) before anything else runs. */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  ensureRequestId(req, res);
  next();
}
