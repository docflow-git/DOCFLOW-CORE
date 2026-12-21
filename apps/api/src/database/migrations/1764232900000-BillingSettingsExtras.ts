import { MigrationInterface, QueryRunner } from "typeorm";

// Stripe VAT tax rate is created from billing_settings.vat_rate (cached here so a rate change creates a new one), and the finance mailbox.
const UP = String.raw`
ALTER TABLE billing_settings
  ADD COLUMN stripe_tax_rate_id  text NULL,
  ADD COLUMN stripe_tax_rate_pct numeric(5,4) NULL,
  ADD COLUMN finance_email       text NULL,
  ADD CONSTRAINT ck_bs_finance_email CHECK (finance_email IS NULL OR finance_email ~ '^[^@\s]+@[^@\s]+$');
GRANT SELECT, UPDATE ON billing_settings TO docflow_app;

-- Archive only: coupons, campaigns, reward programs and the money / finance evidence are never deleted, whoever runs the SQL.
CREATE OR REPLACE FUNCTION trg_billing_no_delete() RETURNS trigger AS $f$
BEGIN RAISE EXCEPTION '% rows are never deleted (archive or close them instead)', TG_TABLE_NAME USING ERRCODE = '23000'; END $f$ LANGUAGE plpgsql;
CREATE TRIGGER trg_coupons_no_delete BEFORE DELETE ON coupons FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_coupon_campaigns_no_delete BEFORE DELETE ON coupon_campaigns FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_coupon_codes_no_delete BEFORE DELETE ON coupon_codes FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_coupon_redemptions_no_delete BEFORE DELETE ON coupon_redemptions FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_reward_programs_no_delete BEFORE DELETE ON reward_programs FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_reward_grants_no_delete BEFORE DELETE ON reward_grants FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_orders_no_delete BEFORE DELETE ON orders FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_order_items_no_delete BEFORE DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_proformas_no_delete BEFORE DELETE ON proformas FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_bank_receipts_no_delete BEFORE DELETE ON bank_receipts FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_finance_decisions_no_delete BEFORE DELETE ON finance_decisions FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_finance_exceptions_no_delete BEFORE DELETE ON finance_exceptions FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
CREATE TRIGGER trg_credit_notes_no_delete BEFORE DELETE ON credit_notes FOR EACH ROW EXECUTE FUNCTION trg_billing_no_delete();
`;
const DOWN = `DROP TRIGGER IF EXISTS trg_coupons_no_delete ON coupons;
DROP TRIGGER IF EXISTS trg_coupon_campaigns_no_delete ON coupon_campaigns;
DROP TRIGGER IF EXISTS trg_coupon_codes_no_delete ON coupon_codes;
DROP TRIGGER IF EXISTS trg_coupon_redemptions_no_delete ON coupon_redemptions;
DROP TRIGGER IF EXISTS trg_reward_programs_no_delete ON reward_programs;
DROP TRIGGER IF EXISTS trg_reward_grants_no_delete ON reward_grants;
DROP TRIGGER IF EXISTS trg_orders_no_delete ON orders;
DROP TRIGGER IF EXISTS trg_order_items_no_delete ON order_items;
DROP TRIGGER IF EXISTS trg_proformas_no_delete ON proformas;
DROP TRIGGER IF EXISTS trg_bank_receipts_no_delete ON bank_receipts;
DROP TRIGGER IF EXISTS trg_finance_decisions_no_delete ON finance_decisions;
DROP TRIGGER IF EXISTS trg_finance_exceptions_no_delete ON finance_exceptions;
DROP TRIGGER IF EXISTS trg_credit_notes_no_delete ON credit_notes;
DROP FUNCTION IF EXISTS trg_billing_no_delete();
ALTER TABLE billing_settings DROP CONSTRAINT ck_bs_finance_email, DROP COLUMN stripe_tax_rate_id, DROP COLUMN stripe_tax_rate_pct, DROP COLUMN finance_email;`;

export class BillingSettingsExtras1764232900000 implements MigrationInterface {
  name = "BillingSettingsExtras1764232900000";
  public async up(q: QueryRunner): Promise<void> { await q.query(UP); }
  public async down(q: QueryRunner): Promise<void> { await q.query(DOWN); }
}
