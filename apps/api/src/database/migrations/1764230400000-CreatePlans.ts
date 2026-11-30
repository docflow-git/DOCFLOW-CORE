import { MigrationInterface, QueryRunner } from "typeorm";

const UP = String.raw`
CREATE TABLE plans (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_code        text NOT NULL REFERENCES products(code),
  code                text NOT NULL UNIQUE,                    -- kyb_pro_monthly
  name                text NOT NULL,                           -- KYB Pro
  description         text NULL,                               -- short text on the plan card

  -- Price (fixed once created: Stripe prices can't change)
  price_amount        numeric(12,2) NOT NULL,                  -- 499.00
  currency            char(3) NOT NULL DEFAULT 'AED',
  billing_interval    text NOT NULL,                           -- month | year
  interval_count      int  NOT NULL DEFAULT 1,                 -- every 1 month / 1 year
  vat_inclusive       boolean NOT NULL DEFAULT false,          -- UAE B2B: price excludes 5% VAT
  trial_days          int  NULL,                               -- NULL = use products.default_trial_days

  -- What the plan gives
  features            jsonb NOT NULL DEFAULT '{}',             -- must match products.feature_schema
  seats_included      int  NOT NULL DEFAULT 1,

  -- Stripe
  stripe_product_id   text NULL,
  stripe_price_id     text NULL UNIQUE,

  -- Store
  status              text NOT NULL DEFAULT 'draft',           -- draft | active | archived
  is_public           boolean NOT NULL DEFAULT true,           -- false = custom/enterprise plan, not listed
  sort_order          int  NOT NULL DEFAULT 100,
  replaces_plan_id    uuid NULL REFERENCES plans(id),          -- new price version of an older plan

  version             int NOT NULL DEFAULT 1,
  created_by          uuid NULL,                               -- DocFlow staff id
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT uq_plan_id_product   UNIQUE (id, product_code),   -- lets subscriptions check plan ↔ product
  CONSTRAINT ck_plan_code         CHECK (code ~ '^[a-z][a-z0-9_]{2,60}$'),
  CONSTRAINT ck_plan_name         CHECK (length(btrim(name)) BETWEEN 2 AND 80),
  CONSTRAINT ck_plan_price        CHECK (price_amount >= 0),
  CONSTRAINT ck_plan_currency     CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT ck_plan_interval     CHECK (billing_interval IN ('month','year')),
  CONSTRAINT ck_plan_interval_cnt CHECK (interval_count BETWEEN 1 AND 12),
  CONSTRAINT ck_plan_trial        CHECK (trial_days IS NULL OR trial_days BETWEEN 0 AND 90),
  CONSTRAINT ck_plan_seats        CHECK (seats_included >= 1),
  CONSTRAINT ck_plan_features     CHECK (jsonb_typeof(features) = 'object'),
  CONSTRAINT ck_plan_status       CHECK (status IN ('draft','active','archived')),
  CONSTRAINT ck_plan_stripe       CHECK (status = 'draft' OR stripe_price_id IS NOT NULL),  -- active needs Stripe
  CONSTRAINT ck_plan_replaces     CHECK (replaces_plan_id IS NULL OR replaces_plan_id <> id)
);

CREATE INDEX ix_plans_store ON plans (product_code, status, sort_order) WHERE is_public;

-- Price, currency, interval and Stripe price never change after the plan is active
CREATE OR REPLACE FUNCTION trg_plans_price_locked() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'draft' AND (
       NEW.price_amount     <> OLD.price_amount OR
       NEW.currency         <> OLD.currency OR
       NEW.billing_interval <> OLD.billing_interval OR
       NEW.interval_count   <> OLD.interval_count OR
       NEW.stripe_price_id IS DISTINCT FROM OLD.stripe_price_id OR
       NEW.product_code     <> OLD.product_code OR
       NEW.code             <> OLD.code) THEN
    RAISE EXCEPTION 'Plan % is live: create a new plan (replaces_plan_id) to change its price', OLD.code;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER plans_price_locked BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION trg_plans_price_locked();
CREATE TRIGGER plans_touch BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION trg_touch();

GRANT SELECT, INSERT, UPDATE ON plans TO docflow_app;
REVOKE DELETE ON plans FROM docflow_app;
`;

const DOWN = `
DROP TABLE IF EXISTS plans;
DROP FUNCTION IF EXISTS trg_plans_price_locked();
`;

export class CreatePlans1764230400000 implements MigrationInterface {
  name = "CreatePlans1764230400000";

  public async up(q: QueryRunner): Promise<void> {
    await q.query(UP);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(DOWN);
  }
}
