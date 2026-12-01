import { MigrationInterface, QueryRunner } from "typeorm";

// Emails that must go out (payment received + invoice). The row is written in the SAME transaction as the payment is
// recorded, so a payment never succeeds without its email being queued; a worker sends it afterwards and retries on failure.
const UP = String.raw`
CREATE TABLE email_outbox (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  seq              bigint      GENERATED ALWAYS AS IDENTITY,
  dedupe_key       text        NOT NULL UNIQUE,            -- "payment_success:in_123": one email per invoice, however often an event is replayed
  kind             text        NOT NULL,                   -- payment_success
  to_email         citext      NOT NULL,
  org_id           uuid        NULL,
  subscription_id  uuid        NULL,                       -- no FK: this is history, it must outlive its subscription row
  payload          jsonb       NOT NULL,                   -- everything the template needs (no secrets)
  status           text        NOT NULL DEFAULT 'pending', -- pending | sent | dead
  attempts         int         NOT NULL DEFAULT 0,
  max_attempts     int         NOT NULL DEFAULT 8,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  locked_until     timestamptz NULL,                       -- a worker crashed -> free again after this
  last_error       text        NULL,
  message_id       text        NULL,                       -- message id once sent
  sent_at          timestamptz NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_eo_kind     CHECK (kind ~ '^[a-z_]+$'),
  CONSTRAINT ck_eo_status   CHECK (status IN ('pending','sent','dead')),
  CONSTRAINT ck_eo_sent     CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
  CONSTRAINT ck_eo_attempts CHECK (attempts BETWEEN 0 AND max_attempts),
  CONSTRAINT ck_eo_dead     CHECK (status <> 'dead' OR last_error IS NOT NULL),
  CONSTRAINT ck_eo_payload  CHECK (jsonb_typeof(payload) = 'object')
);
CREATE INDEX ix_eo_due ON email_outbox (next_attempt_at, seq) WHERE status = 'pending';
CREATE INDEX ix_eo_org ON email_outbox (org_id, created_at DESC) WHERE org_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON email_outbox TO docflow_app;
REVOKE DELETE ON email_outbox FROM docflow_app;
`;

const DOWN = `DROP TABLE IF EXISTS email_outbox;`;

export class CreateEmailOutbox1764231300000 implements MigrationInterface {
  name = "CreateEmailOutbox1764231300000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
