import { MigrationInterface, QueryRunner } from "typeorm";

// Billing part 4: Core-only bank transfer (proformas, receipts, finance decisions, exceptions) and job runs.
const UP = String.raw`
CREATE TABLE proformas (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number             text NOT NULL UNIQUE,
  public_ref         text NOT NULL UNIQUE,
  kind               text NOT NULL,
  order_id           uuid NULL REFERENCES orders(id),
  org_id             uuid NOT NULL REFERENCES organisations(id),
  currency           char(3) NOT NULL DEFAULT 'AED',
  net_amount         numeric(12,2) NOT NULL,
  vat_amount         numeric(12,2) NOT NULL,
  amount_due         numeric(12,2) NOT NULL,
  status             text NOT NULL DEFAULT 'open',
  valid_until        timestamptz NOT NULL,
  grace_until        timestamptz NULL,
  renewal_date       date NULL,
  bank_details       jsonb NOT NULL,
  approved_at        timestamptz NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_pf_kind CHECK (kind IN ('order','renewal')),
  CONSTRAINT ck_pf_status CHECK (status IN ('open','receipt_submitted','awaiting_second_approval','approved','rejected','expired','void')),
  CONSTRAINT ck_pf_amounts CHECK (net_amount >= 0 AND vat_amount >= 0 AND amount_due >= 0),
  CONSTRAINT ck_pf_order CHECK ((kind = 'order') = (order_id IS NOT NULL)),
  CONSTRAINT ck_pf_renewal CHECK ((kind = 'renewal') = (renewal_date IS NOT NULL)),
  CONSTRAINT ck_pf_approved CHECK ((status = 'approved') = (approved_at IS NOT NULL))
);
CREATE UNIQUE INDEX uq_pf_order_open ON proformas (order_id) WHERE kind = 'order' AND status NOT IN ('void','expired');
CREATE UNIQUE INDEX uq_pf_renewal_day ON proformas (org_id, renewal_date) WHERE kind = 'renewal' AND status NOT IN ('void','expired');
CREATE INDEX ix_pf_status ON proformas (status, valid_until);
CREATE TRIGGER proformas_touch BEFORE UPDATE ON proformas FOR EACH ROW EXECUTE FUNCTION trg_touch_at();
ALTER TABLE transactions ADD CONSTRAINT fk_tx_proforma FOREIGN KEY (proforma_id) REFERENCES proformas(id);
CREATE UNIQUE INDEX uq_tx_proforma_item ON transactions (proforma_id, order_item_id) WHERE proforma_id IS NOT NULL AND order_item_id IS NOT NULL;

CREATE TABLE proforma_lines (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proforma_id     uuid NOT NULL REFERENCES proformas(id),
  order_item_id   uuid NULL REFERENCES order_items(id),
  subscription_id uuid NULL REFERENCES subscriptions(id),
  product_code    text NOT NULL,
  description     text NOT NULL,
  net             numeric(12,2) NOT NULL,
  vat             numeric(12,2) NOT NULL,
  total           numeric(12,2) NOT NULL,
  period_start    timestamptz NULL,
  period_end      timestamptz NULL,
  CONSTRAINT ck_pl_amounts CHECK (net >= 0 AND vat >= 0 AND total >= 0)
);
CREATE INDEX ix_pl_proforma ON proforma_lines (proforma_id);
CREATE UNIQUE INDEX uq_pl_renewal ON proforma_lines (subscription_id, period_start) WHERE subscription_id IS NOT NULL AND period_start IS NOT NULL;

CREATE TABLE bank_receipts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proforma_id      uuid NOT NULL REFERENCES proformas(id),
  storage_key      text NOT NULL,
  original_name    text NOT NULL,
  content_type     text NOT NULL,
  size_bytes       int NOT NULL,
  sha256           text NOT NULL,
  claimed_amount   numeric(12,2) NOT NULL,
  claimed_reference text NULL,
  payer_name       text NULL,
  scan_status      text NOT NULL DEFAULT 'pending',
  uploaded_by      uuid NOT NULL REFERENCES users(id),
  uploaded_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_br_type CHECK (content_type IN ('application/pdf','image/png','image/jpeg')),
  CONSTRAINT ck_br_size CHECK (size_bytes > 0),
  CONSTRAINT ck_br_amount CHECK (claimed_amount >= 0),
  CONSTRAINT ck_br_scan CHECK (scan_status IN ('pending','clean','infected','failed'))
);
CREATE INDEX ix_br_proforma ON bank_receipts (proforma_id);

CREATE TABLE finance_decisions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proforma_id        uuid NOT NULL REFERENCES proformas(id),
  decision           text NOT NULL,
  actor              text NOT NULL,
  amount_confirmed   numeric(12,2) NULL,
  reference_matched  boolean NULL,
  comment            text NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ck_fd_decision CHECK (decision IN ('approve','second_approve','reject')),
  CONSTRAINT uq_fd UNIQUE (proforma_id, decision, actor),
  CONSTRAINT ck_fd_reject_comment CHECK (decision <> 'reject' OR (comment IS NOT NULL AND length(btrim(comment)) >= 3))
);

CREATE TABLE finance_exceptions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proforma_id      uuid NULL REFERENCES proformas(id),
  type             text NOT NULL,
  claimed_amount   numeric(12,2) NULL,
  expected_amount  numeric(12,2) NULL,
  reference        text NULL,
  status           text NOT NULL DEFAULT 'open',
  resolved_by      text NULL,
  note             text NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  resolved_at      timestamptz NULL,
  CONSTRAINT ck_fe_type CHECK (type IN ('underpayment','overpayment','missing_reference','unmatched','scan_failed','payer_mismatch')),
  CONSTRAINT ck_fe_status CHECK (status IN ('open','resolved')),
  CONSTRAINT ck_fe_resolved CHECK ((status = 'resolved') = (resolved_at IS NOT NULL))
);
CREATE INDEX ix_fe_open ON finance_exceptions (status, created_at DESC);

CREATE TABLE billing_job_runs (
  job         text NOT NULL,
  run_date    date NOT NULL,
  status      text NOT NULL DEFAULT 'running',
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL,
  summary     jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY (job, run_date),
  CONSTRAINT ck_bjr_status CHECK (status IN ('running','done','failed'))
);

GRANT SELECT, INSERT, UPDATE ON proformas, proforma_lines, bank_receipts, finance_exceptions, billing_job_runs TO docflow_app;
GRANT SELECT, INSERT ON finance_decisions TO docflow_app;
`;
const DOWN = `DROP INDEX IF EXISTS uq_tx_proforma_item;
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS fk_tx_proforma;
DROP TABLE IF EXISTS billing_job_runs, finance_exceptions, finance_decisions, bank_receipts, proforma_lines, proformas CASCADE;`;

export class BillingBankTransfer1764232800000 implements MigrationInterface {
  name = "BillingBankTransfer1764232800000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
