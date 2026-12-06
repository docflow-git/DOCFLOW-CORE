import { BadRequestException, ConflictException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DataSource } from "typeorm";

const KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;

/** Stable JSON (sorted keys) so the same body always hashes the same. */
const canonical = (v: unknown): string =>
  v && typeof v === "object" && !Array.isArray(v)
    ? `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`
    : JSON.stringify(v);

export type Replay<T> = { replay: true; status: number; body: T } | { replay: false };

/**
 * Idempotency-Key support backed by the `api_idempotency_keys` table. Keys are per user (scope "u:<userId>").
 *  - same key + same body, finished   -> the stored response is returned, nothing runs again
 *  - same key + same body, running    -> 409 (the first request is still working)
 *  - same key + different body        -> 422
 *  - the first request fails          -> the key is released so the client can retry with it
 */
@Injectable()
export class IdempotencyService {
  constructor(private readonly ds: DataSource) {}

  validKey(raw: string | undefined): string {
    if (!raw || !KEY_RE.test(raw)) throw new BadRequestException("Send an Idempotency-Key header (16-128 letters, digits, - or _), for example a UUID");
    return raw;
  }

  async begin<T>(scope: string, key: string, method: string, path: string, body: unknown): Promise<Replay<T>> {
    const hash = createHash("sha256").update(canonical(body)).digest("hex");
    for (let attempt = 0; attempt < 2; attempt++) {
      const inserted = await this.ds.query(
        `INSERT INTO api_idempotency_keys (key, scope, method, path, request_hash) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (scope, key) DO NOTHING RETURNING key`,
        [key, scope, method, path, hash],
      );
      if (inserted.length) return { replay: false };

      const [row] = await this.ds.query(
        `SELECT request_hash, status, response_status, response_body, expires_at < now() AS expired
           FROM api_idempotency_keys WHERE scope=$1 AND key=$2`,
        [scope, key],
      );
      if (!row) continue; // released between the two statements: try the insert again
      if (row.expired) {
        await this.ds.query(`DELETE FROM api_idempotency_keys WHERE scope=$1 AND key=$2`, [scope, key]);
        continue;
      }
      if (row.request_hash !== hash) {
        throw new UnprocessableEntityException({ message: "This Idempotency-Key was already used with a different request", code: "IDEMPOTENCY_KEY_REUSED" });
      }
      if (row.status === "completed") return { replay: true, status: row.response_status, body: row.response_body as T };
      throw new ConflictException({ message: "A request with this Idempotency-Key is still being processed", code: "IDEMPOTENCY_IN_PROGRESS" });
    }
    throw new ConflictException({ message: "Could not reserve the Idempotency-Key, try again", code: "IDEMPOTENCY_IN_PROGRESS" });
  }

  complete(scope: string, key: string, status: number, body: unknown) {
    return this.ds.query(
      `UPDATE api_idempotency_keys SET status='completed', response_status=$3, response_body=$4::jsonb, completed_at=now()
        WHERE scope=$1 AND key=$2`,
      [scope, key, status, JSON.stringify(body)],
    );
  }

  release(scope: string, key: string) {
    return this.ds.query(`DELETE FROM api_idempotency_keys WHERE scope=$1 AND key=$2 AND status='in_progress'`, [scope, key]);
  }
}
