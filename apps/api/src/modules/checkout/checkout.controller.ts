import { Body, Controller, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { BillingLimit } from "../../common/decorators/rate-limit.decorator";
import { OwnerGuard } from "../../common/guards/owner.guard";
import type { AuthUser } from "../auth/auth.types";
import { CreateCheckoutSessionDto } from "./checkout.dto";
import { CheckoutService } from "./checkout.service";

/** /v1/checkout: organisation owners only (OwnerGuard: 403 NOT_AN_OWNER). The service also checks the caller owns `customerId`. */
@Controller({ path: "checkout", version: "1" })
@UseGuards(OwnerGuard)
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  /**
   * POST /v1/checkout/sessions { planId, customerId } + header Idempotency-Key
   * -> { subscriptionId, clientSecret, intent } for the Stripe Payment Element.
   * `customerId` is the caller's own user id. The subscription is saved under the caller's organisation.
   */
  @Post("sessions")
  @HttpCode(200)
  // Each call creates Stripe objects: RL_BILLING_PER_MIN (10/min) per user on top of the write limit. No :orgId here, so per user.
  @BillingLimit()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCheckoutSessionDto, @Headers("idempotency-key") key?: string) {
    return this.checkout.createSession(user, dto, key);
  }
}
