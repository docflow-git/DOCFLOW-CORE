import { MigrationInterface, QueryRunner } from "typeorm";

// Billing part 3: wallet ledger, reservations, reward programs, referrals.
const UP = String.raw`
CREATE TABLE reward_programs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  kind        text NOT NULL,
  percent     numeric(5,2) NULL,
  amount      numeric(12,2) NULL,
  milestones  jsonb NOT NULL DEFAULT '[]',
  trigger     text NOT NULL DEFAULT 'first_paid_invoice',
  product_codes text[] NOT NULL DEFAULT '{}',
  billing_interval text NULL,
  starts_at   timestamptz NULL,
  ends_at     timestamptz NULL,
  cap_per_org numeric(12,2) NULL,
  status      text NOT NULL DEFAULT 'draft',
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_rp_kind CHECK (kind IN ('referral_percent','referral_fixed','referral_milestone','cashback_percent')),
  CONSTRAINT ck_rp_value CHECK (
       (kind IN ('referral_percent','cashback_percent') AND percent > 0 AND percent <= 100)
    OR (kind = 'referral_fixed' AND amount > 0)
    OR (kind = 'referral_milestone' AND jsonb_typeof(milestones) = 'array' AND jsonb_array_length(milestones) > 0)),
  CONSTRAINT ck_rp_trigger CHECK (trigger IN ('first_paid_invoice','every_invoice')),
  CONSTRAINT ck_rp_interval CHECK (billing_interval IS NULL OR billing_interval IN ('month','year')),
  CONSTRAINT ck_rp_status CHECK (status IN ('draft','active','archived')),
  CONSTRAINT ck_rp_cap CHECK (cap_per_org IS NULL OR cap_per_org > 0),
  CONSTRAINT ck_rp_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);
CREATE TRIGGER reward_programs_touch BEFORE UPDATE ON reward_programs FOR EACH ROW EXECUTE FUNCTION trg_touch_at();

CREATE TABLE referral_codes (
  org_id     uuid PRIMARY KEY REFERENCES organisations(id),
  code       text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_rc_code CHECK (code ~ '^[A-Z0-9]{8,16}$')
);

CREATE TABLE referrals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_org_id uuid NOT NULL REFERENCES organisations(id),
  referred_org_id uuid NOT NULL UNIQUE REFERENCES organisations(id),
  code            text NOT NULL,
  status          text NOT NULL DEFAULT 'pending',
  qualified_at    timestamptz NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_ref_self CHECK (referrer_org_id <> referred_org_id),
  CONSTRAINT ck_ref_status CHECK (status IN ('pending','qualified','reversed'))
);
CREATE INDEX ix_ref_referrer ON referrals (referrer_org_id, status);

CREATE TABLE wallet_ledger (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid NOT NULL REFERENCES organisations(id),
  entry_type      text NOT NULL,
  amount          numeric(12,2) NOT NULL,
  order_id        uuid NULL REFERENCES orders(id),
  order_item_id   uuid NULL REFERENCES order_items(id),
  reward_grant_id uuid NULL,
  reason          text NULL,
  actor           text NULL,
  idempotency_key text NOT NULL UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_wl_type CHECK (entry_type IN ('reward','referral','cashback','adjustment','spend','refund_restore','reward_reversal')),
  CONSTRAINT ck_wl_amount CHECK (amount <> 0),
  CONSTRAINT ck_wl_sign CHECK (
       (entry_type IN ('reward','referral','cashback','refund_restore') AND amount > 0)
    OR (entry_type IN ('spend','reward_reversal') AND amount < 0)
    OR entry_type = 'adjustment'),
  CONSTRAINT ck_wl_adjust CHECK (entry_type <> 'adjustment' OR (reason IS NOT NULL AND length(btrim(reason)) >= 3 AND actor IS NOT NULL))
);
CREATE INDEX ix_wl_org ON wallet_ledger (org_id, created_at DESC);

CREATE OR REPLACE FUNCTION trg_wallet_ledger_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'wallet_ledger is append-only'; END $$;
CREATE TRIGGER wallet_ledger_no_update BEFORE UPDATE OR DELETE ON wallet_ledger FOR EACH ROW EXECUTE FUNCTION trg_wallet_ledger_immutable();

CREATE TABLE wallet_reservations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organisations(id),
  order_id    uuid NOT NULL UNIQUE REFERENCES orders(id),
  amount      numeric(12,2) NOT NULL,
  status      text NOT NULL DEFAULT 'held',
  created_at  timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz NULL,
  CONSTRAINT ck_wr_amount CHECK (amount > 0),
  CONSTRAINT ck_wr_status CHECK (status IN ('held','consumed','released'))
);
CREATE INDEX ix_wr_org ON wallet_reservations (org_id) WHERE status = 'held';

CREATE TABLE reward_grants (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id     uuid NOT NULL REFERENCES reward_programs(id),
  org_id         uuid NOT NULL REFERENCES organisations(id),
  referral_id    uuid NULL REFERENCES referrals(id),
  transaction_id uuid NOT NULL REFERENCES transactions(id),
  amount         numeric(12,2) NOT NULL,
  status         text NOT NULL DEFAULT 'granted',
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_rg UNIQUE (program_id, org_id, transaction_id),
  CONSTRAINT ck_rg_amount CHECK (amount > 0),
  CONSTRAINT ck_rg_status CHECK (status IN ('granted','reversed'))
);
ALTER TABLE wallet_ledger ADD CONSTRAINT fk_wl_grant FOREIGN KEY (reward_grant_id) REFERENCES reward_grants(id);

GRANT SELECT, INSERT, UPDATE ON reward_programs, referral_codes, referrals, wallet_reservations, reward_grants TO docflow_app;
GRANT SELECT, INSERT ON wallet_ledger TO docflow_app;
`;
const DOWN = `DROP TABLE IF EXISTS wallet_reservations, wallet_ledger, reward_grants, referrals, referral_codes, reward_programs CASCADE; DROP FUNCTION IF EXISTS trg_wallet_ledger_immutable();`;

export class BillingWalletRewards1764232700000 implements MigrationInterface {
  name = "BillingWalletRewards1764232700000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
