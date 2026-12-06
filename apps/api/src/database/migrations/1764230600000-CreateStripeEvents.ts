import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE TABLE stripe_events (
  stripe_event_id         text PRIMARY KEY,                    -- evt_... (each event handled once)
  type                    text NOT NULL,                       -- invoice.paid, customer.subscription.updated ...
  api_version             text NULL,
  livemode                boolean NOT NULL,                    -- production must only accept true
  stripe_created_at       timestamptz NOT NULL,                -- event.created (used for ordering)

  -- extracted for lookup
  stripe_customer_id      text NULL,
  stripe_subscription_id  text NULL,
  org_id                  uuid NULL REFERENCES organisations(id),

  payload                 jsonb NOT NULL,                      -- full event as received
  status                  text NOT NULL DEFAULT 'received',    -- received | processed | ignored | failed
  attempts                int  NOT NULL DEFAULT 0,
  error                   text NULL,
  received_at             timestamptz NOT NULL DEFAULT now(),
  processed_at            timestamptz NULL,

  CONSTRAINT ck_se_id       CHECK (stripe_event_id ~ '^evt_'),
  CONSTRAINT ck_se_status   CHECK (status IN ('received','processed','ignored','failed')),
  CONSTRAINT ck_se_done     CHECK ((status IN ('processed','ignored')) = (processed_at IS NOT NULL)),
  CONSTRAINT ck_se_failed   CHECK (status <> 'failed' OR error IS NOT NULL),
  CONSTRAINT ck_se_payload  CHECK (jsonb_typeof(payload) = 'object')
);

CREATE INDEX ix_se_pending ON stripe_events (received_at) WHERE status IN ('received','failed');
CREATE INDEX ix_se_sub     ON stripe_events (stripe_subscription_id, stripe_created_at);
CREATE INDEX ix_se_org     ON stripe_events (org_id, received_at DESC) WHERE org_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON stripe_events TO docflow_app;
REVOKE DELETE ON stripe_events FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS stripe_events;
`;

export class CreateStripeEvents1764230600000 implements MigrationInterface {
  name = "CreateStripeEvents1764230600000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
