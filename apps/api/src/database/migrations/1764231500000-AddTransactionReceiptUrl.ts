import { MigrationInterface, QueryRunner } from "typeorm";

// The receipt is a separate Stripe document from the invoice: it proves the card payment (Stripe's charge.receipt_url).
// Only paid invoices have one.
export class AddTransactionReceiptUrl1764231500000 implements MigrationInterface {
  name = "AddTransactionReceiptUrl1764231500000";
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE transactions ADD COLUMN receipt_url text NULL`);
  }
  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE transactions DROP COLUMN receipt_url`);
  }
}
