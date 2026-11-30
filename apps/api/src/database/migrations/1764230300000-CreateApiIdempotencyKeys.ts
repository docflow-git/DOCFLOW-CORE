import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE TABLE api_idempotency_keys (
  key              text NOT NULL,                         -- from the Idempotency-Key header (UUID v4)
  scope            text NOT NULL,                         -- "u:<userId>" — keys are per user
  method           text NOT NULL,
  path             text NOT NULL,
  request_hash     text NOT NULL,                         -- sha256 of the canonical JSON body
  status           text NOT NULL DEFAULT 'in_progress',   -- in_progress | completed
  response_status  int  NULL,
  response_body    jsonb NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz NULL,
  expires_at       timestamptz NOT NULL DEFAULT now() + interval '24 hours',

  PRIMARY KEY (scope, key),
  CONSTRAINT ck_idem_key    CHECK (key ~ '^[A-Za-z0-9_-]{16,128}$'),
  CONSTRAINT ck_idem_status CHECK (status IN ('in_progress','completed')),
  CONSTRAINT ck_idem_done   CHECK ((status = 'completed') = (completed_at IS NOT NULL AND response_status IS NOT NULL))
);
CREATE INDEX ix_idem_expiry ON api_idempotency_keys (expires_at);   -- hourly cleanup job

GRANT SELECT, INSERT, UPDATE, DELETE ON api_idempotency_keys TO docflow_app;  -- cleanup deletes expired rows
`;

const DOWN = `
DROP TABLE IF EXISTS api_idempotency_keys;
`;

export class CreateApiIdempotencyKeys1764230300000 implements MigrationInterface {
  name = "CreateApiIdempotencyKeys1764230300000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
