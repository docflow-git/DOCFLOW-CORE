import assert from "node:assert/strict";
import { test } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { StripeWebhookService } from "./stripe-webhook.service";

/** Minimal wiring: only what handle() touches before it saves the event. */
function service(settings: Record<string, unknown>, livemode: boolean) {
  const config = { get: (k: string) => settings[k] } as never;
  const stripe = {
    webhookSecret: "whsec_test",
    client: { webhooks: { constructEvent: () => ({ id: "evt_1", type: "ping", livemode, created: 1, data: { object: {} } }) } },
  } as never;
  let n = 0;
  const ds = { query: async () => (n++ === 0 ? [] : [{ status: "processed" }]) } as never; // reported as a duplicate: nothing else runs
  return new StripeWebhookService(ds, stripe, config, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never);
}

test("production rejects a test event by default", async () => {
  const s = service({ "app.isProduction": true }, false);
  await assert.rejects(() => s.handle(Buffer.from("{}"), "sig"), (e: unknown) => e instanceof BadRequestException && /Test events/.test((e as Error).message));
});

test("production accepts a test event when STRIPE_ACCEPT_TEST_EVENTS=true", async () => {
  const s = service({ "app.isProduction": true, STRIPE_ACCEPT_TEST_EVENTS: "true" }, false);
  await assert.doesNotReject(() => s.handle(Buffer.from("{}"), "sig"));
});

test("production still accepts a live event", async () => {
  const s = service({ "app.isProduction": true }, true);
  await assert.doesNotReject(() => s.handle(Buffer.from("{}"), "sig"));
});

test("anything other than 'true' keeps the rule on", async () => {
  const s = service({ "app.isProduction": true, STRIPE_ACCEPT_TEST_EVENTS: "yes" }, false);
  await assert.rejects(() => s.handle(Buffer.from("{}"), "sig"), BadRequestException);
});
