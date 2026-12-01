import { registerAs } from "@nestjs/config";

export default registerAs("stripe", () => ({
  secretKey: process.env.STRIPE_SECRET_KEY ?? "",
  /** whsec_... of the webhook endpoint (local: printed by `stripe listen`). Without it the webhook answers 503. */
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
}));
