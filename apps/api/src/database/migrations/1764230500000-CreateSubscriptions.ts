import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE TABLE subscriptions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                    uuid NOT NULL REFERENCES organisations(id),
  product_code              text NOT NULL REFERENCES products(code),
  plan_id                   uuid NOT NULL,

  -- Stripe
  stripe_subscription_id    text NULL UNIQUE,                  -- set once checkout completes
  stripe_price_id           text NULL,                         -- price actually billed (snapshot)
  stripe_checkout_session_id text NULL UNIQUE,

  -- State (mirrors Stripe)
  status                    text NOT NULL DEFAULT 'incomplete',
  quantity                  int  NOT NULL DEFAULT 1,           -- seats bought
  features                  jsonb NOT NULL DEFAULT '{}',       -- snapshot of plan features when bought/changed

  trial_start               timestamptz NULL,
  trial_end                 timestamptz NULL,
  current_period_start      timestamptz NULL,
  current_period_end        timestamptz NULL,
  cancel_at_period_end      boolean NOT NULL DEFAULT false,
  canceled_at               timestamptz NULL,
  ended_at                  timestamptz NULL,
  grace_until               timestamptz NULL,                  -- after a failed payment
  last_stripe_event_at      timestamptz NULL,                  -- ignore older (out-of-order) webhooks

  created_by                uuid NULL REFERENCES users(id),    -- owner who started checkout
  version                   int NOT NULL DEFAULT 1,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),

  -- the plan must belong to the same product
  CONSTRAINT fk_sub_plan_product FOREIGN KEY (plan_id, product_code)
                                 REFERENCES plans (id, product_code),
  CONSTRAINT ck_sub_status   CHECK (status IN ('incomplete','incomplete_expired','trialing','active',
                                               'past_due','unpaid','paused','canceled')),
  CONSTRAINT ck_sub_quantity CHECK (quantity >= 1),
  CONSTRAINT ck_sub_features CHECK (jsonb_typeof(features) = 'object'),
  CONSTRAINT ck_sub_trial    CHECK (trial_end IS NULL OR trial_start IS NULL OR trial_end >= trial_start),
  CONSTRAINT ck_sub_period   CHECK (current_period_end IS NULL OR current_period_start IS NULL
                                    OR current_period_end > current_period_start),
  CONSTRAINT ck_sub_ended    CHECK (status <> 'canceled' OR ended_at IS NOT NULL OR cancel_at_period_end),
  CONSTRAINT ck_sub_stripe   CHECK (status IN ('incomplete','incomplete_expired') OR stripe_subscription_id IS NOT NULL)
);

-- One live subscription per company + product
CREATE UNIQUE INDEX uq_sub_org_product_live
  ON subscriptions (org_id, product_code)
  WHERE status NOT IN ('canceled','incomplete_expired');

CREATE INDEX ix_sub_org     ON subscriptions (org_id);
CREATE INDEX ix_sub_renewal ON subscriptions (current_period_end) WHERE status IN ('active','trialing','past_due');
CREATE INDEX ix_sub_grace   ON subscriptions (grace_until) WHERE grace_until IS NOT NULL;

CREATE TRIGGER subscriptions_touch BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

GRANT SELECT, INSERT, UPDATE ON subscriptions TO docflow_app;
REVOKE DELETE ON subscriptions FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS subscriptions;
`;

export class CreateSubscriptions1764230500000 implements MigrationInterface {
  name = "CreateSubscriptions1764230500000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
