import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";

/** One shared Stripe client. `client` throws 503 when STRIPE_SECRET_KEY is not set. */
@Injectable()
export class StripeService {
  private readonly stripe: Stripe | null;
  readonly webhookSecret: string;

  constructor(config: ConfigService) {
    const secret = config.get<string>("stripe.secretKey");
    this.stripe = secret ? new Stripe(secret) : null;
    this.webhookSecret = config.get<string>("stripe.webhookSecret") ?? "";
  }

  get client(): Stripe {
    if (!this.stripe) throw new ServiceUnavailableException("Payments are not configured");
    return this.stripe;
  }
}
