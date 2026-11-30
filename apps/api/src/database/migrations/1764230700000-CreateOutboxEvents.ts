import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE TABLE outbox_events (
  id                 uuid        PRIMARY KEY DEFAULT gen_random_uuid(), -- sent as X-Event-Id
  seq                bigint      GENERATED ALWAYS AS IDENTITY,          -- global order

  event_type         text        NOT NULL,   -- subscription.activated ...
  aggregate_type     text        NOT NULL,   -- subscription | organisation | user
  aggregate_id       uuid        NOT NULL,
  aggregate_version  int         NOT NULL,   -- product ignores older versions
  org_id             uuid        NULL REFERENCES organisations(id),

  destination        text        NOT NULL,   -- product code: kyb | workspace | einvoice | suite
  payload            jsonb       NOT NULL,
  occurred_at        timestamptz NOT NULL DEFAULT now(),

  status             text        NOT NULL DEFAULT 'pending',  -- pending | sent | dead
  attempts           int         NOT NULL DEFAULT 0,
  max_attempts       int         NOT NULL DEFAULT 10,
  next_attempt_at    timestamptz NOT NULL DEFAULT now(),
  locked_until       timestamptz NULL,       -- worker crashed → free again after this
  last_error         text        NULL,
  last_http_status   int         NULL,
  sent_at            timestamptz NULL,

  CONSTRAINT ck_ob_type      CHECK (event_type ~ '^[a-z_]+\.[a-z_]+$'),
  CONSTRAINT ck_ob_aggregate CHECK (aggregate_type IN ('subscription','organisation','user')),
  CONSTRAINT ck_ob_dest      CHECK (destination ~ '^[a-z][a-z0-9_]{1,30}$'),
  CONSTRAINT ck_ob_status    CHECK (status IN ('pending','sent','dead')),
  CONSTRAINT ck_ob_sent      CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
  CONSTRAINT ck_ob_attempts  CHECK (attempts BETWEEN 0 AND max_attempts),
  CONSTRAINT ck_ob_dead      CHECK (status <> 'dead' OR last_error IS NOT NULL),
  CONSTRAINT ck_ob_payload   CHECK (jsonb_typeof(payload) = 'object')
);

CREATE INDEX ix_ob_due  ON outbox_events (next_attempt_at, seq)        WHERE status = 'pending';
CREATE INDEX ix_ob_dead ON outbox_events (occurred_at DESC)            WHERE status = 'dead';
CREATE INDEX ix_ob_org  ON outbox_events (org_id, occurred_at DESC)    WHERE org_id IS NOT NULL;
CREATE INDEX ix_ob_agg  ON outbox_events (aggregate_type, aggregate_id, seq);

GRANT SELECT, INSERT, UPDATE ON outbox_events TO docflow_app;
REVOKE DELETE ON outbox_events FROM docflow_app;   -- cleanup of old 'sent' rows runs as docflow_owner
`;

const DOWN = `
DROP TABLE IF EXISTS outbox_events;
`;

export class CreateOutboxEvents1764230700000 implements MigrationInterface {
  name = "CreateOutboxEvents1764230700000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
