import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";

const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Returns the request's id, creating it on first use (an incoming X-Request-Id is kept if it looks safe) and echoing it back. */
export function ensureRequestId(req: Request & { id?: string }, res: Response): string {
  if (req.id) return req.id;
  const incoming = req.headers["x-request-id"];
  const id = typeof incoming === "string" && SAFE_ID.test(incoming) ? incoming : randomUUID();
  req.id = id;
  res.setHeader("X-Request-Id", id);
  return id;
}
