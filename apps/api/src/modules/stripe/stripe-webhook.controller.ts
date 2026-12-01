import { BadRequestException, Controller, Headers, HttpCode, Post, RawBodyRequest, Req } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "../../common/decorators/public.decorator";
import { SkipResponseTransform } from "../../common/decorators/response-message.decorator";
import { StripeWebhookService } from "./stripe-webhook.service";

/**
 * POST /v1/stripe/webhook. Called by Stripe, so: no user token (the Stripe signature is the authentication),
 * no rate limit, and no { data, meta } envelope.
 */
@Controller({ path: "stripe/webhook", version: "1" })
@Public()
@SkipThrottle()
@SkipResponseTransform()
export class StripeWebhookController {
  constructor(private readonly webhook: StripeWebhookService) {}

  @Post()
  @HttpCode(200)
  handle(@Req() req: RawBodyRequest<Request>, @Headers("stripe-signature") signature?: string) {
    if (!req.rawBody || !signature) throw new BadRequestException("Missing body or Stripe-Signature");
    return this.webhook.handle(req.rawBody, signature);
  }
}
