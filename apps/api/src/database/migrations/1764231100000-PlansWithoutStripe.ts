import { MigrationInterface, QueryRunner } from "typeorm";

// Plans live only in DocFlow. Stripe receives the price at checkout time (price_data), straight from Core.
//  - plans no longer store Stripe ids
//  - after a plan is published only its identity (product_code, code) is frozen; price edits apply to NEW subscribers
//  - a subscription keeps its own copy of the price it was bought at
//  - a draft can be discarded (soft delete: docflow_app has no DELETE)
// price_amount >= 0 is already enforced by ck_plan_price (0 = free plan), so it is not added again.
const UP = String.raw`
ALTER TABLE plans DROP CONSTRAINT ck_plan_stripe;
ALTER TABLE plans DROP COLUMN stripe_product_id, DROP COLUMN stripe_price_id;

ALTER TABLE plans DROP CONSTRAINT ck_plan_status;
ALTER TABLE plans ADD  CONSTRAINT ck_plan_status CHECK (status IN ('draft','active','archived','discarded'));

DROP TRIGGER plans_price_locked ON plans;
DROP FUNCTION trg_plans_price_locked();

CREATE OR REPLACE FUNCTION trg_plans_identity_locked() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'draft' AND (NEW.product_code <> OLD.product_code OR NEW.code <> OLD.code) THEN
    RAISE EXCEPTION 'Plan %: product and code cannot change once the plan is published', OLD.code;
  END IF;
  IF OLD.status IN ('archived','discarded') AND NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'Plan % is % and cannot change status', OLD.code, OLD.status;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER plans_identity_locked BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION trg_plans_identity_locked();

-- Price the customer subscribed at (copied from the plan at subscribe time; later plan edits do not touch it)
ALTER TABLE subscriptions
  ADD COLUMN price_amount     numeric(12,2) NOT NULL,
  ADD COLUMN currency         char(3)       NOT NULL,
  ADD COLUMN billing_interval text          NOT NULL,
  ADD COLUMN interval_count   int           NOT NULL,
  ADD COLUMN vat_inclusive    boolean       NOT NULL,
  ADD CONSTRAINT ck_sub_price    CHECK (price_amount >= 0),
  ADD CONSTRAINT ck_sub_currency CHECK (currency ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT ck_sub_interval CHECK (billing_interval IN ('month','year')),
  ADD CONSTRAINT ck_sub_int_cnt  CHECK (interval_count BETWEEN 1 AND 12);
-- subscriptions.stripe_price_id is already NULL-able: free plans (price 0) never reach Stripe.
`;

const DOWN = String.raw`
ALTER TABLE subscriptions
  DROP CONSTRAINT ck_sub_price, DROP CONSTRAINT ck_sub_currency, DROP CONSTRAINT ck_sub_interval, DROP CONSTRAINT ck_sub_int_cnt,
  DROP COLUMN price_amount, DROP COLUMN currency, DROP COLUMN billing_interval, DROP COLUMN interval_count, DROP COLUMN vat_inclusive;

DROP TRIGGER plans_identity_locked ON plans;
DROP FUNCTION trg_plans_identity_locked();

UPDATE plans SET status = 'archived' WHERE status = 'discarded';
ALTER TABLE plans DROP CONSTRAINT ck_plan_status;
ALTER TABLE plans ADD  CONSTRAINT ck_plan_status CHECK (status IN ('draft','active','archived'));

ALTER TABLE plans ADD COLUMN stripe_product_id text NULL, ADD COLUMN stripe_price_id text NULL UNIQUE;
`;

export class PlansWithoutStripe1764231100000 implements MigrationInterface {
  name = "PlansWithoutStripe1764231100000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
