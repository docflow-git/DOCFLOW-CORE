import { MigrationInterface, QueryRunner } from "typeorm";

// Billing part 2: coupons, quotes, orders, reservations/redemptions, subscription + transaction extensions, credit notes.
const UP = String.raw`
CREATE TABLE coupon_campaigns (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text NULL,
  starts_at   timestamptz NULL,
  ends_at     timestamptz NULL,
  status      text NOT NULL DEFAULT 'active',
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_cc_code   CHECK (code ~ '^[a-z0-9][a-z0-9_-]{1,60}$'),
  CONSTRAINT ck_cc_status CHECK (status IN ('active','archived')),
  CONSTRAINT ck_cc_dates  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE TRIGGER coupon_campaigns_touch BEFORE UPDATE ON coupon_campaigns FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

CREATE TABLE coupons (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NULL,                       -- NULL when the coupon is a generated-codes campaign (codes live in coupon_codes)
  campaign_id      uuid NULL REFERENCES coupon_campaigns(id),
  name             text NOT NULL,
  status           text NOT NULL DEFAULT 'draft',
  discount_type    text NOT NULL,
  percent_off      numeric(5,2) NULL,
  amount_off       numeric(12,2) NULL,
  duration         text NOT NULL DEFAULT 'first_invoice',
  duration_months  int NULL,
  product_codes    text[] NOT NULL DEFAULT '{}',
  plan_ids         uuid[] NOT NULL DEFAULT '{}',
  billing_interval text NULL,
  customer_type    text NOT NULL DEFAULT 'any',
  applies_to       text NOT NULL DEFAULT 'order',
  min_order_amount numeric(12,2) NULL,
  allowed_org_ids  uuid[] NOT NULL DEFAULT '{}',
  upgrade_only     boolean NOT NULL DEFAULT false,
  starts_at        timestamptz NULL,
  ends_at          timestamptz NULL,
  max_redemptions  int NULL,
  once_per_org     boolean NOT NULL DEFAULT false,
  stripe_coupon_id text NULL,
  created_by       text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_cp_status   CHECK (status IN ('draft','active','archived')),
  CONSTRAINT ck_cp_type     CHECK (discount_type IN ('percent','fixed')),
  CONSTRAINT ck_cp_value    CHECK ((discount_type = 'percent' AND percent_off > 0 AND percent_off <= 100 AND amount_off IS NULL)
                                OR (discount_type = 'fixed'   AND amount_off > 0 AND percent_off IS NULL)),
  CONSTRAINT ck_cp_duration CHECK (duration IN ('first_invoice','months','forever')
                                AND ((duration = 'months') = (duration_months IS NOT NULL))
                                AND (duration_months IS NULL OR duration_months BETWEEN 1 AND 60)),
  CONSTRAINT ck_cp_interval CHECK (billing_interval IS NULL OR billing_interval IN ('month','year')),
  CONSTRAINT ck_cp_customer CHECK (customer_type IN ('any','new','existing')),
  CONSTRAINT ck_cp_applies  CHECK (applies_to IN ('order','plan','addons','one_time_fees')),
  CONSTRAINT ck_cp_min      CHECK (min_order_amount IS NULL OR min_order_amount >= 0),
  CONSTRAINT ck_cp_dates    CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at),
  CONSTRAINT ck_cp_max      CHECK (max_redemptions IS NULL OR max_redemptions >= 1),
  CONSTRAINT ck_cp_code     CHECK (code IS NULL OR code ~ '^[A-Z0-9][A-Z0-9_-]{2,40}$')
);
CREATE UNIQUE INDEX uq_coupon_code ON coupons (code) WHERE code IS NOT NULL;
CREATE INDEX ix_coupon_campaign ON coupons (campaign_id);
CREATE TRIGGER coupons_touch BEFORE UPDATE ON coupons FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

-- An active coupon may change only its end date and total uses (and be archived, or get its Stripe id). Archived is final.
CREATE OR REPLACE FUNCTION trg_coupons_active_locked() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'archived' AND NEW.status <> 'archived' THEN RAISE EXCEPTION 'Coupon is archived'; END IF;
  IF OLD.status IN ('active','archived') AND (
       NEW.code IS DISTINCT FROM OLD.code OR NEW.discount_type <> OLD.discount_type OR
       NEW.percent_off IS DISTINCT FROM OLD.percent_off OR NEW.amount_off IS DISTINCT FROM OLD.amount_off OR
       NEW.duration <> OLD.duration OR NEW.duration_months IS DISTINCT FROM OLD.duration_months OR
       NEW.product_codes <> OLD.product_codes OR NEW.plan_ids <> OLD.plan_ids OR
       NEW.billing_interval IS DISTINCT FROM OLD.billing_interval OR NEW.customer_type <> OLD.customer_type OR
       NEW.applies_to <> OLD.applies_to OR NEW.min_order_amount IS DISTINCT FROM OLD.min_order_amount OR
       NEW.allowed_org_ids <> OLD.allowed_org_ids OR NEW.upgrade_only <> OLD.upgrade_only OR
       NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.once_per_org <> OLD.once_per_org OR
       NEW.campaign_id IS DISTINCT FROM OLD.campaign_id OR NEW.name <> OLD.name) THEN
    RAISE EXCEPTION 'An active coupon can only change its end date and total uses';
  END IF;
  IF OLD.status = 'archived' AND (NEW.ends_at IS DISTINCT FROM OLD.ends_at OR NEW.max_redemptions IS DISTINCT FROM OLD.max_redemptions) THEN
    RAISE EXCEPTION 'Coupon is archived';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER coupons_active_locked BEFORE UPDATE ON coupons FOR EACH ROW EXECUTE FUNCTION trg_coupons_active_locked();

CREATE TABLE coupon_codes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id          uuid NOT NULL REFERENCES coupons(id),
  code               text NOT NULL UNIQUE,
  status             text NOT NULL DEFAULT 'unused',
  used_by_order_id   uuid NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_ccode_status CHECK (status IN ('unused','reserved','used','void')),
  CONSTRAINT ck_ccode_code   CHECK (code ~ '^[A-Z0-9]{8,20}$')
);
CREATE INDEX ix_ccode_coupon ON coupon_codes (coupon_id, status);

CREATE TABLE quotes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             uuid NOT NULL REFERENCES organisations(id),
  user_id            uuid NOT NULL REFERENCES users(id),
  status             text NOT NULL DEFAULT 'open',
  expires_at         timestamptz NOT NULL,
  request            jsonb NOT NULL,
  calc               jsonb NOT NULL,
  snapshot_hash      text NOT NULL,
  vat_rate           numeric(5,4) NOT NULL,
  coupon_id          uuid NULL REFERENCES coupons(id),
  coupon_code_id     uuid NULL REFERENCES coupon_codes(id),
  subtotal           numeric(12,2) NOT NULL,
  discount_total     numeric(12,2) NOT NULL,
  vat_total          numeric(12,2) NOT NULL,
  total              numeric(12,2) NOT NULL,
  wallet_applied     numeric(12,2) NOT NULL,
  due_now            numeric(12,2) NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_q_status CHECK (status IN ('open','used','expired')),
  CONSTRAINT ck_q_amounts CHECK (subtotal >= 0 AND discount_total >= 0 AND vat_total >= 0 AND total >= 0 AND wallet_applied >= 0 AND due_now >= 0)
);
CREATE INDEX ix_quotes_org ON quotes (org_id, created_at DESC);

CREATE TABLE orders (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_ref              text NOT NULL UNIQUE,
  org_id                  uuid NOT NULL REFERENCES organisations(id),
  user_id                 uuid NOT NULL REFERENCES users(id),
  quote_id                uuid NULL REFERENCES quotes(id),
  payment_method          text NOT NULL,
  status                  text NOT NULL,
  currency                char(3) NOT NULL DEFAULT 'AED',
  vat_rate                numeric(5,4) NOT NULL,
  subtotal                numeric(12,2) NOT NULL,
  discount_total          numeric(12,2) NOT NULL,
  vat_total               numeric(12,2) NOT NULL,
  total                   numeric(12,2) NOT NULL,
  wallet_applied          numeric(12,2) NOT NULL,
  due_now                 numeric(12,2) NOT NULL,
  coupon_id               uuid NULL REFERENCES coupons(id),
  coupon_code_id          uuid NULL REFERENCES coupon_codes(id),
  stripe_setup_intent_id  text NULL UNIQUE,
  idempotency_key         text NOT NULL,
  expires_at              timestamptz NULL,
  paid_at                 timestamptz NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_order_idem UNIQUE (user_id, idempotency_key),
  CONSTRAINT ck_o_method CHECK (payment_method IN ('card','bank_transfer','none')),
  CONSTRAINT ck_o_status CHECK (status IN ('pending_payment','partially_paid','awaiting_transfer','paid','expired','cancelled','refunded')),
  CONSTRAINT ck_o_amounts CHECK (subtotal >= 0 AND discount_total >= 0 AND vat_total >= 0 AND total >= 0 AND wallet_applied >= 0 AND due_now >= 0),
  CONSTRAINT ck_o_paid CHECK ((status IN ('paid','refunded')) = (paid_at IS NOT NULL) OR status = 'refunded')
);
CREATE INDEX ix_orders_org ON orders (org_id, created_at DESC);
CREATE INDEX ix_orders_open ON orders (status, expires_at) WHERE status IN ('pending_payment','partially_paid','awaiting_transfer');
CREATE TRIGGER orders_touch BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION trg_touch_at();
ALTER TABLE coupon_codes ADD CONSTRAINT fk_ccode_order FOREIGN KEY (used_by_order_id) REFERENCES orders(id);

CREATE TABLE order_items (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id               uuid NOT NULL REFERENCES orders(id),
  product_code           text NOT NULL REFERENCES products(code),
  plan_id                uuid NOT NULL,
  billing_interval       text NOT NULL,
  kind                   text NOT NULL DEFAULT 'new',
  lines                  jsonb NOT NULL,
  subtotal               numeric(12,2) NOT NULL,
  discount               numeric(12,2) NOT NULL DEFAULT 0,
  net                    numeric(12,2) NOT NULL,
  vat                    numeric(12,2) NOT NULL,
  total                  numeric(12,2) NOT NULL,
  wallet_applied         numeric(12,2) NOT NULL DEFAULT 0,
  charge_amount          numeric(12,2) NOT NULL,
  payment_status         text NOT NULL DEFAULT 'pending',
  subscription_id        uuid NULL REFERENCES subscriptions(id),
  stripe_subscription_id text NULL,
  stripe_invoice_id      text NULL,
  failure_reason         text NULL,
  fulfilled_at           timestamptz NULL,
  position               int NOT NULL DEFAULT 0,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_oi_order_product UNIQUE (order_id, product_code),
  CONSTRAINT fk_oi_plan_product FOREIGN KEY (plan_id, product_code) REFERENCES plans (id, product_code),
  CONSTRAINT ck_oi_interval CHECK (billing_interval IN ('month','year')),
  CONSTRAINT ck_oi_kind CHECK (kind IN ('new','plan_change','addon_change')),
  CONSTRAINT ck_oi_status CHECK (payment_status IN ('pending','processing','requires_action','paid','failed','cancelled','refunded')),
  CONSTRAINT ck_oi_amounts CHECK (subtotal >= 0 AND discount >= 0 AND net >= 0 AND vat >= 0 AND total >= 0 AND wallet_applied >= 0 AND charge_amount >= 0),
  CONSTRAINT ck_oi_wallet CHECK (wallet_applied <= total),
  CONSTRAINT ck_oi_fulfil CHECK (fulfilled_at IS NULL OR payment_status IN ('paid','refunded'))
);
CREATE UNIQUE INDEX uq_oi_stripe_sub ON order_items (stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;
CREATE TRIGGER order_items_touch BEFORE UPDATE ON order_items FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

CREATE TABLE coupon_reservations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id       uuid NOT NULL REFERENCES coupons(id),
  coupon_code_id  uuid NULL REFERENCES coupon_codes(id),
  order_id        uuid NOT NULL UNIQUE REFERENCES orders(id),
  org_id          uuid NOT NULL REFERENCES organisations(id),
  status          text NOT NULL DEFAULT 'held',
  locked_discount jsonb NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  released_at     timestamptz NULL,
  CONSTRAINT ck_cr_status CHECK (status IN ('held','consumed','released'))
);
CREATE INDEX ix_cr_coupon ON coupon_reservations (coupon_id, status);
CREATE INDEX ix_cr_org ON coupon_reservations (org_id, coupon_id) WHERE status IN ('held','consumed');

CREATE TABLE coupon_redemptions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id       uuid NOT NULL REFERENCES coupons(id),
  coupon_code_id  uuid NULL REFERENCES coupon_codes(id),
  order_id        uuid NOT NULL UNIQUE REFERENCES orders(id),
  org_id          uuid NOT NULL REFERENCES organisations(id),
  discount_amount numeric(12,2) NOT NULL,
  status          text NOT NULL DEFAULT 'active',
  reversed_at     timestamptz NULL,
  reversal_reason text NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_cred_status CHECK (status IN ('active','reversed')),
  CONSTRAINT ck_cred_amount CHECK (discount_amount >= 0),
  CONSTRAINT ck_cred_rev CHECK ((status = 'reversed') = (reversed_at IS NOT NULL))
);
CREATE UNIQUE INDEX uq_cred_once_org ON coupon_redemptions (coupon_id, org_id) WHERE status = 'active';
-- once_per_org is checked in the service; the unique index above is only usable for coupons flagged once_per_org,
-- so it is replaced by a trigger that applies it only to those coupons:
DROP INDEX uq_cred_once_org;
CREATE OR REPLACE FUNCTION trg_cred_once_per_org() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'active' AND (SELECT once_per_org FROM coupons WHERE id = NEW.coupon_id) AND EXISTS (
       SELECT 1 FROM coupon_redemptions WHERE coupon_id = NEW.coupon_id AND org_id = NEW.org_id AND status = 'active' AND id <> NEW.id) THEN
    RAISE EXCEPTION 'Coupon already used by this organisation' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER coupon_redemptions_once BEFORE INSERT OR UPDATE ON coupon_redemptions FOR EACH ROW EXECUTE FUNCTION trg_cred_once_per_org();

-- Subscriptions: payment method, bank transfer, discount carry-over, pending downgrade, restriction
-- the old rule (live needs a Stripe id) cannot hold for bank transfer and free-for-good subscriptions; ck_sub_stripe_card keeps it for cards
ALTER TABLE subscriptions DROP CONSTRAINT ck_sub_stripe;
ALTER TABLE subscriptions
  ADD COLUMN payment_method        text NOT NULL DEFAULT 'card',
  ADD COLUMN order_item_id         uuid NULL,
  ADD COLUMN billing_anchor        timestamptz NULL,
  ADD COLUMN restricted_at         timestamptz NULL,
  ADD COLUMN pending_plan_id       uuid NULL,
  ADD COLUMN pending_change_at     timestamptz NULL,
  ADD COLUMN coupon_id             uuid NULL REFERENCES coupons(id),
  ADD COLUMN discount_type         text NULL,
  ADD COLUMN discount_value        numeric(12,2) NULL,
  ADD COLUMN discount_invoices_left int NULL,
  ADD COLUMN discount_forever      boolean NOT NULL DEFAULT false,
  ADD COLUMN next_invoice_net      numeric(12,2) NULL,
  ADD CONSTRAINT ck_sub_pm CHECK (payment_method IN ('card','bank_transfer','none')),
  ADD CONSTRAINT ck_sub_disc CHECK (discount_type IS NULL OR discount_type IN ('percent','fixed')),
  ADD CONSTRAINT ck_sub_stripe_card CHECK (payment_method <> 'card' OR status NOT IN ('active','past_due','unpaid','paused')
                                           OR stripe_subscription_id IS NOT NULL),
  ADD CONSTRAINT ck_sub_no_stripe CHECK (payment_method = 'card' OR stripe_subscription_id IS NULL);

CREATE TABLE subscription_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id  uuid NOT NULL REFERENCES subscriptions(id),
  extra_id         uuid NOT NULL REFERENCES extras(id),
  kind             text NOT NULL,
  quantity         int NOT NULL DEFAULT 1,
  unit_price       numeric(12,2) NOT NULL,
  billing_interval text NOT NULL,
  status           text NOT NULL DEFAULT 'active',
  pending_quantity int NULL,
  effective_from   timestamptz NOT NULL DEFAULT now(),
  ends_at          timestamptz NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_si_kind CHECK (kind IN ('module','addon')),
  CONSTRAINT ck_si_qty CHECK (quantity >= 1 AND unit_price >= 0),
  CONSTRAINT ck_si_interval CHECK (billing_interval IN ('month','year')),
  CONSTRAINT ck_si_status CHECK (status IN ('active','pending_removal','removed'))
);
CREATE UNIQUE INDEX uq_si_live ON subscription_items (subscription_id, extra_id) WHERE status <> 'removed';
CREATE TRIGGER subscription_items_touch BEFORE UPDATE ON subscription_items FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

-- Transactions: bank transfers have no Stripe invoice; refunds keep history
ALTER TABLE transactions
  ALTER COLUMN stripe_invoice_id DROP NOT NULL,
  ADD COLUMN payment_method      text NOT NULL DEFAULT 'card',
  ADD COLUMN core_invoice_number text NULL UNIQUE,
  ADD COLUMN order_id            uuid NULL REFERENCES orders(id),
  ADD COLUMN order_item_id       uuid NULL REFERENCES order_items(id),
  ADD COLUMN proforma_id         uuid NULL,
  ADD COLUMN kind                text NOT NULL DEFAULT 'invoice',
  ADD COLUMN net_amount          numeric(12,2) NULL,
  ADD COLUMN discount_amount     numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN wallet_amount       numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN refunded_amount     numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE transactions DROP CONSTRAINT ck_tx_status, DROP CONSTRAINT ck_tx_paid;
ALTER TABLE transactions
  ADD CONSTRAINT ck_tx_status CHECK (status IN ('paid','failed','open','void','refunded')),
  ADD CONSTRAINT ck_tx_paid CHECK ((status IN ('paid','refunded')) = (paid_at IS NOT NULL)),
  ADD CONSTRAINT ck_tx_pm CHECK (payment_method IN ('card','bank_transfer','none')),
  ADD CONSTRAINT ck_tx_kind CHECK (kind IN ('invoice','renewal')),
  ADD CONSTRAINT ck_tx_stripe CHECK (payment_method <> 'card' OR stripe_invoice_id IS NOT NULL OR core_invoice_number IS NOT NULL),
  ADD CONSTRAINT ck_tx_nostripe CHECK (payment_method = 'card' OR stripe_invoice_id IS NULL),
  ADD CONSTRAINT ck_tx_refund CHECK (refunded_amount >= 0 AND refunded_amount <= amount_paid + wallet_amount);
CREATE INDEX ix_tx_order ON transactions (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE credit_notes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number         text NOT NULL UNIQUE,
  transaction_id uuid NOT NULL REFERENCES transactions(id),
  order_id       uuid NULL REFERENCES orders(id),
  amount         numeric(12,2) NOT NULL,
  vat_amount     numeric(12,2) NOT NULL DEFAULT 0,
  reason         text NOT NULL,
  created_by     text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_crn_amount CHECK (amount > 0 AND vat_amount >= 0),
  CONSTRAINT ck_crn_reason CHECK (length(btrim(reason)) BETWEEN 3 AND 500)
);

GRANT SELECT, INSERT, UPDATE ON coupon_campaigns, coupons, coupon_codes, quotes, orders, order_items,
  coupon_reservations, coupon_redemptions, subscription_items, credit_notes TO docflow_app;
`;

const DOWN = String.raw`
DROP TABLE IF EXISTS credit_notes, subscription_items, coupon_redemptions, coupon_reservations, order_items CASCADE;
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS ck_tx_status, DROP CONSTRAINT IF EXISTS ck_tx_paid, DROP CONSTRAINT IF EXISTS ck_tx_pm,
  DROP CONSTRAINT IF EXISTS ck_tx_kind, DROP CONSTRAINT IF EXISTS ck_tx_stripe, DROP CONSTRAINT IF EXISTS ck_tx_nostripe,
  DROP CONSTRAINT IF EXISTS ck_tx_refund,
  DROP COLUMN IF EXISTS payment_method, DROP COLUMN IF EXISTS core_invoice_number, DROP COLUMN IF EXISTS order_id,
  DROP COLUMN IF EXISTS order_item_id, DROP COLUMN IF EXISTS proforma_id, DROP COLUMN IF EXISTS kind, DROP COLUMN IF EXISTS net_amount,
  DROP COLUMN IF EXISTS discount_amount, DROP COLUMN IF EXISTS wallet_amount, DROP COLUMN IF EXISTS refunded_amount;
DELETE FROM transactions WHERE stripe_invoice_id IS NULL;
ALTER TABLE transactions ALTER COLUMN stripe_invoice_id SET NOT NULL;
ALTER TABLE transactions ADD CONSTRAINT ck_tx_status CHECK (status IN ('paid','failed','open','void')),
  ADD CONSTRAINT ck_tx_paid CHECK ((status = 'paid') = (paid_at IS NOT NULL));
ALTER TABLE subscriptions
  DROP CONSTRAINT IF EXISTS ck_sub_pm, DROP CONSTRAINT IF EXISTS ck_sub_disc, DROP CONSTRAINT IF EXISTS ck_sub_stripe_card, DROP CONSTRAINT IF EXISTS ck_sub_no_stripe,
  DROP COLUMN IF EXISTS payment_method, DROP COLUMN IF EXISTS order_item_id, DROP COLUMN IF EXISTS billing_anchor, DROP COLUMN IF EXISTS restricted_at,
  DROP COLUMN IF EXISTS pending_plan_id, DROP COLUMN IF EXISTS pending_change_at, DROP COLUMN IF EXISTS coupon_id, DROP COLUMN IF EXISTS discount_type,
  DROP COLUMN IF EXISTS discount_value, DROP COLUMN IF EXISTS discount_invoices_left, DROP COLUMN IF EXISTS discount_forever, DROP COLUMN IF EXISTS next_invoice_net;
ALTER TABLE subscriptions ADD CONSTRAINT ck_sub_stripe CHECK (status IN ('incomplete','incomplete_expired','trialing') OR stripe_subscription_id IS NOT NULL) NOT VALID;
DROP TABLE IF EXISTS orders, quotes, coupon_codes, coupons, coupon_campaigns CASCADE;
DROP FUNCTION IF EXISTS trg_coupons_active_locked(); DROP FUNCTION IF EXISTS trg_cred_once_per_org();
`;

export class BillingOrdersCoupons1764232600000 implements MigrationInterface {
  name = "BillingOrdersCoupons1764232600000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
