import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { StripeService } from "../../stripe/stripe.service";
import { conflict } from "../billing-errors";
import type { PriceLine } from "../pricing/pricing";

export interface CardInfo { brand: string | null; last4: string | null; expMonth: number | null; expYear: number | null }
export interface ChargeResult { invoiceId: string; amountDue: number; paid: boolean; taxFils: number; receiptUrl: string | null; failure?: string }

/** Everything Core asks of Stripe when a CARD subscription changes. Core computes every amount; Stripe only moves the money. */
export interface CardChangePort {
  /** One off-session invoice for `netFils` + VAT on the customer's saved card. The same idempotencyKey always gives the same invoice. */
  charge(i: { customerId: string; stripeSubscriptionId: string; netFils: number; vatRate: string; expectedTotalFils: number; description: string; idempotencyKey: string }): Promise<ChargeResult>;
  /** Replaces the recurring lines of the Stripe subscription (no proration: Core already charged the difference). */
  replaceItems(i: { stripeSubscriptionId: string; interval: "month" | "year"; lines: PriceLine[]; idempotencyKey: string }): Promise<void>;
  setCancelAtPeriodEnd(stripeSubscriptionId: string, value: boolean, idempotencyKey: string): Promise<void>;
  /** Brand, last four digits and expiry of the card on the subscription. Never the full number. Null when unknown. */
  card(stripeSubscriptionId: string): Promise<CardInfo | null>;
}

/** The real implementation on the Stripe SDK (test mode keys only in non-production). */
@Injectable()
export class StripeCardChanges implements CardChangePort {
  private readonly log = new Logger("CardChanges");
  constructor(private readonly ds: DataSource, private readonly stripe: StripeService) {}

  private async taxRate(vatRate: string): Promise<string> {
    const [s] = await this.ds.query(`SELECT vat_rate, stripe_tax_rate_id, stripe_tax_rate_pct FROM billing_settings WHERE id`);
    if (s.stripe_tax_rate_id && s.stripe_tax_rate_pct === s.vat_rate && s.vat_rate === vatRate) return s.stripe_tax_rate_id;
    const tr = await this.stripe.client.taxRates.create({ display_name: "VAT", percentage: Number(vatRate) * 100, inclusive: false, country: "AE", jurisdiction: "AE" });
    await this.ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = $1, stripe_tax_rate_pct = $2 WHERE id AND vat_rate = $2`, [tr.id, vatRate]);
    return tr.id;
  }

  async charge(i: Parameters<CardChangePort["charge"]>[0]): Promise<ChargeResult> {
    const stripe = this.stripe.client;
    const taxRate = await this.taxRate(i.vatRate);
    const sub = await stripe.subscriptions.retrieve(i.stripeSubscriptionId);
    const pm = typeof sub.default_payment_method === "string" ? sub.default_payment_method : sub.default_payment_method?.id;
    if (typeof sub.customer === "string" ? sub.customer !== i.customerId : sub.customer?.id !== i.customerId) throw conflict("CUSTOMER_MISMATCH", "This subscription does not belong to your organisation's payment account.");
    const inv = await stripe.invoices.create(
      { customer: i.customerId, collection_method: "charge_automatically", auto_advance: false, pending_invoice_items_behavior: "exclude", description: i.description, currency: "aed", ...(pm ? { default_payment_method: pm } : {}), default_tax_rates: [taxRate], metadata: { stripeSubscriptionId: i.stripeSubscriptionId } },
      { idempotencyKey: `${i.idempotencyKey}:inv` });
    await stripe.invoiceItems.create({ customer: i.customerId, invoice: inv.id!, amount: i.netFils, currency: "aed", description: i.description, tax_rates: [taxRate] }, { idempotencyKey: `${i.idempotencyKey}:item` });
    const final = await stripe.invoices.finalizeInvoice(inv.id!, {}, { idempotencyKey: `${i.idempotencyKey}:fin` });
    const tax = ((final as unknown as { total_taxes?: { amount: number }[] }).total_taxes ?? []).reduce((s, t) => s + t.amount, 0);
    // Core's amount is the only amount that may be charged: anything else is voided before the card is touched
    if (final.amount_due !== i.expectedTotalFils || (final.currency ?? "").toLowerCase() !== "aed") {
      await stripe.invoices.voidInvoice(final.id!).catch(() => undefined);
      return { invoiceId: final.id!, amountDue: final.amount_due, paid: false, taxFils: tax, receiptUrl: null, failure: "AMOUNT_MISMATCH" };
    }
    try {
      const paid = await stripe.invoices.pay(final.id!, { off_session: true, ...(pm ? { payment_method: pm } : {}) }, { idempotencyKey: `${i.idempotencyKey}:pay` });
      return { invoiceId: paid.id!, amountDue: paid.amount_due, paid: paid.status === "paid", taxFils: tax, receiptUrl: paid.hosted_invoice_url ?? null };
    } catch (e) {
      await stripe.invoices.voidInvoice(final.id!).catch(() => undefined);
      return { invoiceId: final.id!, amountDue: final.amount_due, paid: false, taxFils: tax, receiptUrl: null, failure: (e as { code?: string })?.code === "authentication_required" ? "Your bank needs you to confirm this payment. Please pay from your card settings." : "Your card was declined." };
    }
  }

  async replaceItems(i: Parameters<CardChangePort["replaceItems"]>[0]): Promise<void> {
    const stripe = this.stripe.client;
    const sub = await stripe.subscriptions.retrieve(i.stripeSubscriptionId);
    const items: { id?: string; deleted?: boolean; price_data?: object; quantity?: number }[] = sub.items.data.map((x) => ({ id: x.id, deleted: true }));
    for (const l of i.lines) {
      const prod = await stripe.products.create({ name: l.name, metadata: { stripeSubscriptionId: i.stripeSubscriptionId } }, { idempotencyKey: `${i.idempotencyKey}:p:${l.refId}` });
      items.push({ price_data: { currency: "aed", product: prod.id, unit_amount: l.unit, recurring: { interval: i.interval } }, quantity: l.quantity });
    }
    await stripe.subscriptions.update(i.stripeSubscriptionId, { items: items as never, proration_behavior: "none" }, { idempotencyKey: `${i.idempotencyKey}:upd` });
  }

  async setCancelAtPeriodEnd(id: string, value: boolean, idempotencyKey: string): Promise<void> {
    await this.stripe.client.subscriptions.update(id, { cancel_at_period_end: value }, { idempotencyKey });
  }

  async card(id: string): Promise<CardInfo | null> {
    try {
      const sub = await this.stripe.client.subscriptions.retrieve(id, { expand: ["default_payment_method"] });
      const pm = sub.default_payment_method;
      if (!pm || typeof pm === "string" || !pm.card) return null;
      return { brand: pm.card.brand ?? null, last4: pm.card.last4 ?? null, expMonth: pm.card.exp_month ?? null, expYear: pm.card.exp_year ?? null };
    } catch (e) {
      this.log.warn(`card lookup failed: ${(e as Error).message}`);
      return null;
    }
  }
}
