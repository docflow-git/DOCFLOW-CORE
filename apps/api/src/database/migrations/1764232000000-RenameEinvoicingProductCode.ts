import { MigrationInterface, QueryRunner } from "typeorm";

// The e-invoice product code was created as 'e_invoicing'. Every other place (store, docs, outbox comments) uses 'einvoice'.
// products.code is immutable by trigger, so the trigger is switched off for the rename and back on straight after.
// Skipped when there is no 'e_invoicing' row (fresh or already-correct databases) or 'einvoice' already exists.
// plans and subscriptions reference products(code) without CASCADE: if either holds an 'e_invoicing' row the UPDATE fails and
// the migration rolls back, so no subscription can be orphaned.
const rename = (from: string, to: string) => `
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM products WHERE code = '${from}') AND NOT EXISTS (SELECT 1 FROM products WHERE code = '${to}') THEN
    ALTER TABLE products DISABLE TRIGGER products_code_immutable;
    UPDATE products SET code = '${to}' WHERE code = '${from}';
    ALTER TABLE products ENABLE TRIGGER products_code_immutable;
    UPDATE transactions  SET product_code = '${to}' WHERE product_code = '${from}';
    UPDATE outbox_events SET destination  = '${to}' WHERE destination  = '${from}';
  END IF;
END $$;`;

export class RenameEinvoicingProductCode1764232000000 implements MigrationInterface {
  name = "RenameEinvoicingProductCode1764232000000";
  public async up(q: QueryRunner): Promise<void> { await q.query(rename("e_invoicing", "einvoice")); }
  public async down(q: QueryRunner): Promise<void> { await q.query(rename("einvoice", "e_invoicing")); }
}
