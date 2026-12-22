import { MigrationInterface, QueryRunner } from "typeorm";

// Billing part 1: settings, invoice numbering, plan families, module catalogue (extras / plan_extras).
// See DocFlow-Billing-Table-Design.md.
const UP = String.raw`
-- audit_log must be able to point at the new billing objects
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target CHECK (target_type IN
  ('organisation','subscription','plan','product','user','email','member','invitation',
   'coupon','campaign','order','proforma','wallet','reward_program','extra','settings','transaction','exception'));

-- like trg_touch(), but for tables without a version column
CREATE OR REPLACE FUNCTION trg_touch_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

CREATE TABLE billing_settings (
  id                         boolean PRIMARY KEY DEFAULT true CHECK (id),
  vat_rate                   numeric(5,4)  NOT NULL DEFAULT 0.0500,   -- Finance still confirming 5%: configuration, not code
  wallet_vat_treatment       text          NOT NULL DEFAULT 'after_vat',
  proforma_validity_days     int           NOT NULL DEFAULT 7,
  grace_period_days          int           NOT NULL DEFAULT 7,
  second_approval_threshold  numeric(12,2) NULL,                      -- NULL = no second approval
  bank_details               jsonb         NOT NULL DEFAULT '{}',
  workspace_charging_enabled boolean       NOT NULL DEFAULT false,
  receipt_max_bytes          int           NOT NULL DEFAULT 5242880,
  quote_ttl_minutes          int           NOT NULL DEFAULT 30,
  updated_by                 text          NULL,
  updated_at                 timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT ck_bs_vat       CHECK (vat_rate >= 0 AND vat_rate < 1),
  CONSTRAINT ck_bs_wallet    CHECK (wallet_vat_treatment IN ('after_vat')),
  CONSTRAINT ck_bs_validity  CHECK (proforma_validity_days BETWEEN 1 AND 90),
  CONSTRAINT ck_bs_grace     CHECK (grace_period_days BETWEEN 0 AND 90),
  CONSTRAINT ck_bs_threshold CHECK (second_approval_threshold IS NULL OR second_approval_threshold > 0),
  CONSTRAINT ck_bs_bank      CHECK (jsonb_typeof(bank_details) = 'object'),
  CONSTRAINT ck_bs_receipt   CHECK (receipt_max_bytes BETWEEN 1024 AND 20971520),
  CONSTRAINT ck_bs_quote     CHECK (quote_ttl_minutes BETWEEN 1 AND 1440)
);
INSERT INTO billing_settings (id) VALUES (true);
CREATE TRIGGER billing_settings_touch BEFORE UPDATE ON billing_settings FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

CREATE TABLE invoice_sequences (
  kind        text   NOT NULL,
  year        int    NOT NULL,
  last_value  bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, year),
  CONSTRAINT ck_is_kind CHECK (kind IN ('proforma','tax_invoice','credit_note'))
);

-- Plan families: the monthly and yearly rows of one plan share (product_code, plan_family_code).
ALTER TABLE plans ADD COLUMN plan_family_code text NULL, ADD COLUMN is_preorder boolean NOT NULL DEFAULT false;
UPDATE plans SET plan_family_code = regexp_replace(code, '_(monthly|yearly|annual|annually)$', '');
ALTER TABLE plans ALTER COLUMN plan_family_code SET NOT NULL;
-- writers that predate families (and older tests) still work: the family defaults to the code minus its period suffix
CREATE OR REPLACE FUNCTION trg_plan_family_default() RETURNS trigger AS $f$
BEGIN
  IF NEW.plan_family_code IS NULL THEN
    NEW.plan_family_code := regexp_replace(NEW.code, '_(monthly|yearly|annual|annually)$', '');
  END IF;
  RETURN NEW;
END $f$ LANGUAGE plpgsql;
CREATE TRIGGER trg_plans_family_default BEFORE INSERT ON plans FOR EACH ROW EXECUTE FUNCTION trg_plan_family_default();
ALTER TABLE plans ADD CONSTRAINT ck_plan_family CHECK (plan_family_code ~ '^[a-z][a-z0-9_]{1,60}$');
CREATE UNIQUE INDEX uq_plan_family_interval ON plans (product_code, plan_family_code, billing_interval, interval_count)
  WHERE status <> 'discarded';

CREATE TABLE extras (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_code   text NOT NULL REFERENCES products(code),
  code           text NOT NULL,
  kind           text NOT NULL,
  name           text NOT NULL,
  description    text NULL,
  unlocks        jsonb NOT NULL DEFAULT '{}',
  price_monthly  numeric(12,2) NOT NULL DEFAULT 0,
  price_yearly   numeric(12,2) NULL,
  unit           text NULL,
  max_quantity   int NULL,
  status         text NOT NULL DEFAULT 'draft',
  sort_order     int NOT NULL DEFAULT 100,
  created_by     text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_extra_id_product UNIQUE (id, product_code),
  CONSTRAINT uq_extra_code       UNIQUE (product_code, code),
  CONSTRAINT ck_extra_code   CHECK (code ~ '^[a-z][a-z0-9_]{1,60}$'),
  CONSTRAINT ck_extra_kind   CHECK (kind IN ('module','addon','one_time_fee')),
  CONSTRAINT ck_extra_name   CHECK (length(btrim(name)) BETWEEN 2 AND 80),
  CONSTRAINT ck_extra_prices CHECK (price_monthly >= 0 AND (price_yearly IS NULL OR price_yearly >= 0)),
  CONSTRAINT ck_extra_unlock CHECK (jsonb_typeof(unlocks) = 'object'),
  CONSTRAINT ck_extra_qty    CHECK (max_quantity IS NULL OR max_quantity >= 1),
  CONSTRAINT ck_extra_status CHECK (status IN ('draft','active','archived'))
);
CREATE INDEX ix_extras_product ON extras (product_code, status, sort_order);
CREATE TRIGGER extras_touch BEFORE UPDATE ON extras FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

-- Exactly the table DocFlow supplied. "Not available" = no row for that (family, extra).
CREATE TABLE plan_extras (
  product_code        text          NOT NULL REFERENCES products(code),
  plan_family_code    text          NOT NULL,
  extra_id            uuid          NOT NULL,
  availability        text          NOT NULL,
  price_monthly       numeric(12,2) NULL,
  price_yearly        numeric(12,2) NULL,
  features            jsonb         NULL,
  created_by          text          NOT NULL,
  created_at          timestamptz   NOT NULL DEFAULT now(),
  updated_at          timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (product_code, plan_family_code, extra_id),
  CONSTRAINT fk_pe_extra FOREIGN KEY (extra_id, product_code) REFERENCES extras (id, product_code),
  CONSTRAINT ck_pe_avail CHECK (availability IN ('included','paid')),
  CONSTRAINT ck_pe_price CHECK (availability = 'paid' OR (price_monthly IS NULL AND price_yearly IS NULL)),
  CONSTRAINT ck_pe_nonneg CHECK ((price_monthly IS NULL OR price_monthly >= 0) AND (price_yearly IS NULL OR price_yearly >= 0)),
  CONSTRAINT ck_pe_features CHECK (features IS NULL OR jsonb_typeof(features) = 'object')
);
CREATE TRIGGER plan_extras_touch BEFORE UPDATE ON plan_extras FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

GRANT SELECT, UPDATE ON billing_settings TO docflow_app;
GRANT SELECT, INSERT, UPDATE ON invoice_sequences, extras TO docflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON plan_extras TO docflow_app;  -- configuration, not financial history
`;

const DOWN = String.raw`
DROP TABLE IF EXISTS plan_extras, extras, invoice_sequences, billing_settings;
DROP FUNCTION IF EXISTS trg_touch_at();
DROP INDEX IF EXISTS uq_plan_family_interval;
DROP TRIGGER IF EXISTS trg_plans_family_default ON plans;
DROP FUNCTION IF EXISTS trg_plan_family_default();
ALTER TABLE plans DROP CONSTRAINT IF EXISTS ck_plan_family, DROP COLUMN IF EXISTS plan_family_code, DROP COLUMN IF EXISTS is_preorder;
ALTER TABLE audit_log DROP CONSTRAINT ck_al_target;
ALTER TABLE audit_log ADD CONSTRAINT ck_al_target CHECK (target_type IN ('organisation','subscription','plan','product','user','email','member','invitation'));
`;

export class BillingCatalogue1764232500000 implements MigrationInterface {
  name = "BillingCatalogue1764232500000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
