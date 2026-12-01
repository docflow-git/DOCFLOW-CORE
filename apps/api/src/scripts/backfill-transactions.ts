import "reflect-metadata";
import { config } from "dotenv";
import Stripe from "stripe";
import { DataSource } from "typeorm";
import { TransactionRecorderService, STATUS_BY_EVENT, isRecordable } from "../modules/transactions/transaction-recorder.service";
import { StripeReceiptService } from "../modules/stripe/stripe-receipt.service";
import { Transaction } from "../modules/transactions/transaction.entity";
import { TransactionsRepository } from "../modules/transactions/transactions.repository";

/**
 * One-off, safe to run again: builds `transactions` from the invoice events already stored in `stripe_events`.
 * Events are replayed oldest first through the same code the webhook uses, so the newest one wins and a second run changes nothing.
 * The rows come from stripe_events only. The one exception: a receipt link is not in any stored event, so for paid invoices
 * that still have none it makes a read-only lookup in Stripe (nothing in Stripe is changed).
 * Run:  pnpm --filter @docflow/api backfill:transactions
 */
config({ path: ".env.local" });
config({ path: ".env" });

(async () => {
  const ds = new DataSource({ type: "postgres", url: process.env.DATABASE_URL, entities: [Transaction] });
  await ds.initialize();
  try {
    const recorder = new TransactionRecorderService(new TransactionsRepository(ds.getRepository(Transaction)));
    const events: { stripe_event_id: string; type: string; created: number; payload: { data: { object: any } } }[] = await ds.query(
      `SELECT stripe_event_id, type, extract(epoch FROM stripe_created_at)::int AS created, payload
         FROM stripe_events WHERE type = ANY($1::text[]) ORDER BY stripe_created_at, received_at`,
      [Object.keys(STATUS_BY_EVENT)],
    );

    let written = 0, skipped = 0, failed = 0;
    for (const e of events) {
      if (!isRecordable(e.type)) continue;
      try {
        const wrote = await ds.transaction((m) => recorder.record(m, e.payload.data.object, e.type as keyof typeof STATUS_BY_EVENT, e.created));
        wrote ? written++ : skipped++;
      } catch (err) {
        failed++;
        console.warn(`  ${e.type} ${e.stripe_event_id}: ${err instanceof Error ? err.message : err}`);
      }
    }

    // Receipt links for paid invoices that have none yet.
    let receipts = 0;
    if (process.env.STRIPE_SECRET_KEY) {
      const lookup = new StripeReceiptService({ client: new Stripe(process.env.STRIPE_SECRET_KEY) } as never);
      const missing: { id: string; stripe_invoice_id: string }[] = await ds.query(`SELECT id, stripe_invoice_id FROM transactions WHERE status = 'paid' AND receipt_url IS NULL`);
      for (const t of missing) {
        const url = await lookup.urlFor(t.stripe_invoice_id);
        if (url) { await ds.query(`UPDATE transactions SET receipt_url = $2, updated_at = now() WHERE id = $1`, [t.id, url]); receipts++; }
      }
    }
    const [{ n }] = await ds.query(`SELECT count(*)::int AS n FROM transactions`);
    console.log(`Looked at ${events.length} invoice event(s): ${written} written, ${skipped} skipped (not a subscription invoice, or an older event), ${failed} failed. ${receipts} receipt link(s) added. transactions now has ${n} row(s).`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    await ds.destroy();
  }
})().catch((e) => { console.error(e); process.exit(1); });
