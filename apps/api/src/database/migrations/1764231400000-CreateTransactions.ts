import { MigrationInterface, QueryRunner } from "typeorm";

// One row per Stripe subscription invoice: the money side of a subscription (paid, failed, still open, or void).
// Filled by the Stripe webhook in the same transaction that updates the subscription. No refunds: DocFlow does not support them.
const UP = String.raw`
CREATE TABLE transactions (
  id                      uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_invoice_id       text          NOT NULL UNIQUE,          -- in_...: a replayed event updates this row, never adds a second
  invoice_number          text          NULL,                     -- Stripe's number, e.g. 3YXFOSBQ-0004 (set when the invoice is finalized)

  org_id                  uuid          NOT NULL REFERENCES organisations(id),
  subscription_id         uuid          NULL,                     -- no FK: this is financial history, it must outlive its subscription row
  stripe_subscription_id  text          NULL,
  product_code            text          NOT NULL,
  plan_name               text          NOT NULL,                 -- snapshot, so a later rename does not rewrite history

  status                  text          NOT NULL,                 -- paid | failed | open | void
  billing_reason          text          NULL,                     -- subscription_create | subscription_cycle | ...
  currency                char(3)       NOT NULL,
  amount_due              numeric(12,2) NOT NULL,                 -- decimal strings end to end, never floats
  amount_paid             numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount              numeric(12,2) NOT NULL DEFAULT 0,
  attempt_count           int           NOT NULL DEFAULT 0,       -- how many times Stripe tried to collect
  failure_reason          text          NULL,

  period_start            timestamptz   NULL,
  period_end              timestamptz   NULL,
  issued_at               timestamptz   NOT NULL,                 -- when Stripe created the invoice
  paid_at                 timestamptz   NULL,

  hosted_invoice_url      text          NULL,                     -- Stripe's invoice page
  invoice_pdf_url         text          NULL,                     -- the PDF (download link for the admin)

  last_event_at           timestamptz   NOT NULL,                 -- time of the Stripe event that wrote this row: older events never overwrite newer ones
  created_at              timestamptz   NOT NULL DEFAULT now(),
  updated_at              timestamptz   NOT NULL DEFAULT now(),

  CONSTRAINT ck_tx_status   CHECK (status IN ('paid','failed','open','void')),
  CONSTRAINT ck_tx_currency CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT ck_tx_amounts  CHECK (amount_due >= 0 AND amount_paid >= 0 AND tax_amount >= 0),
  CONSTRAINT ck_tx_attempts CHECK (attempt_count >= 0),
  CONSTRAINT ck_tx_paid     CHECK ((status = 'paid') = (paid_at IS NOT NULL))
);
CREATE INDEX ix_tx_issued ON transactions (issued_at DESC, id);
CREATE INDEX ix_tx_org    ON transactions (org_id, issued_at DESC);
CREATE INDEX ix_tx_status ON transactions (status, issued_at DESC);
CREATE INDEX ix_tx_sub    ON transactions (subscription_id) WHERE subscription_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON transactions TO docflow_app;
REVOKE DELETE ON transactions FROM docflow_app;
`;

const DOWN = `DROP TABLE IF EXISTS transactions;`;

export class CreateTransactions1764231400000 implements MigrationInterface {
  name = "CreateTransactions1764231400000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
