import { Injectable, Logger } from "@nestjs/common";
import type Stripe from "stripe";
import { StripeService } from "./stripe.service";

/** Finds the receipt link of a paid invoice. The receipt belongs to the card charge, which the invoice does not point to any more. */
@Injectable()
export class StripeReceiptService {
  private readonly log = new Logger("StripeReceipt");

  constructor(private readonly stripe: StripeService) {}

  /**
   * Stripe's receipt page URL for the invoice, or null. Best effort: a receipt is a nice extra, so an error here
   * must never fail the webhook event that is recording the payment.
   */
  async urlFor(invoiceId: string | undefined | null): Promise<string | null> {
    if (!invoiceId) return null;
    try {
      const payments = await this.stripe.client.invoicePayments.list(
        { invoice: invoiceId, expand: ["data.payment.payment_intent.latest_charge"] },
        { timeout: 8_000 },
      );
      for (const p of payments.data) {
        const charge = (p.payment.payment_intent as Stripe.PaymentIntent | null)?.latest_charge as Stripe.Charge | null | undefined;
        if (charge && typeof charge === "object" && charge.receipt_url) return charge.receipt_url;
      }
      return null;
    } catch (e) {
      this.log.warn(`No receipt for ${invoiceId}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }
}
