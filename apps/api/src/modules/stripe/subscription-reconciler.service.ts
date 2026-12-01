import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { SubscriptionSyncService } from "./subscription-sync.service";
import { StripeService } from "./stripe.service";

export interface ReconcileResult { checked: number; fixed: number; missing: number; errors: number }

/**
 * Safety net for missed webhooks. For every subscription that is not in a final state, ask Stripe for the real status and,
 * when it differs from ours, apply it the same way a webhook would (status, audit row, outbox row for activation / cancellation).
 * It never cancels or changes anything in Stripe: it only reads.
 */
@Injectable()
export class SubscriptionReconcilerService {
  private readonly log = new Logger("Reconcile");

  constructor(private readonly ds: DataSource, private readonly stripe: StripeService, private readonly sync: SubscriptionSyncService) {}

  async run(now: Date = new Date()): Promise<ReconcileResult> {
    const subs: { id: string; status: string; stripe_subscription_id: string }[] = await this.ds.query(
      `SELECT id, status, stripe_subscription_id FROM subscriptions
        WHERE status NOT IN ('canceled','incomplete_expired') AND stripe_subscription_id IS NOT NULL ORDER BY created_at`,
    );
    const result: ReconcileResult = { checked: 0, fixed: 0, missing: 0, errors: 0 };
    const source = { id: `reconcile-${now.toISOString().slice(0, 10)}`, type: "reconciliation", actor: "system" as const, created: Math.floor(now.getTime() / 1000) };

    for (const s of subs) {
      result.checked++;
      try {
        const remote = await this.stripe.client.subscriptions.retrieve(s.stripe_subscription_id);
        if (remote.status === s.status) continue;
        const outcome = await this.ds.transaction((m) => this.sync.sync(m, remote, source));
        if (outcome === "processed") {
          result.fixed++;
          this.log.warn(`Subscription ${s.id}: ${s.status} -> ${remote.status} (a webhook was missed)`);
        }
      } catch (e) {
        if ((e as { code?: string }).code === "resource_missing") {
          result.missing++;
          this.log.error(`Subscription ${s.id}: ${s.stripe_subscription_id} does not exist in Stripe; left as it is`);
        } else {
          result.errors++;
          this.log.error(`Subscription ${s.id}: ${e instanceof Error ? e.message : e}`); // one bad subscription never stops the rest
        }
      }
    }
    this.log.log(`Reconciled ${result.checked} subscription(s): ${result.fixed} fixed, ${result.missing} missing in Stripe, ${result.errors} errors`);
    return result;
  }
}
