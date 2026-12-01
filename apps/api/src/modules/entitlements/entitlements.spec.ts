import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.types";
import { EntitlementsController } from "./entitlements.controller";
import { EntitlementsQueryDto } from "./entitlements.dto";
import type { EntitlementRow, EntitlementsRepository } from "./entitlements.repository";
import { EntitlementsService } from "./entitlements.service";

const ORG = "0b9c6c1e-0000-4000-8000-000000000001";
const FEATURES = { kys_suppliers: true, max_suppliers: 50 };
const sub = (over: Partial<EntitlementRow> = {}): EntitlementRow => ({
  status: "active", quantity: 3, features: FEATURES, trialEnd: null, currentPeriodEnd: new Date("2027-01-01"), cancelAtPeriodEnd: false,
  planCode: "kyb_starter_monthly", planName: "Starter", ...over,
});

function service(opts: { org?: string | null; product?: boolean; sub?: EntitlementRow | null }) {
  const repo = {
    organisationStatus: async () => (opts.org === undefined ? "active" : opts.org),
    productExists: async () => opts.product ?? true,
    currentSubscription: async () => (opts.sub === undefined ? null : opts.sub),
  } as unknown as EntitlementsRepository;
  return new EntitlementsService(repo);
}

describe("EntitlementsService", () => {
  it("returns the status, plan code, dates and the bought features for an active subscription", async () => {
    const e = await service({ sub: sub() }).get(ORG, "kyb");
    assert.deepEqual(e, { status: "active", planCode: "kyb_starter_monthly", trialEnd: null, currentPeriodEnd: new Date("2027-01-01"), features: FEATURES });
  });

  it("keeps the features for trialing and past_due (Stripe is still retrying the payment)", async () => {
    for (const status of ["trialing", "past_due"] as const) {
      const e = await service({ sub: sub({ status }) }).get(ORG, "kyb");
      assert.deepEqual([e.status, e.features], [status, FEATURES], status);
    }
  });

  it("reports the trial end for a trialing subscription", async () => {
    const trialEnd = new Date("2026-12-15");
    assert.deepEqual((await service({ sub: sub({ status: "trialing", trialEnd }) }).get(ORG, "kyb")).trialEnd, trialEnd);
  });

  it("gives no features for a subscription that is not paid up, but still reports its status and plan", async () => {
    for (const status of ["incomplete", "unpaid", "paused"] as const) {
      const e = await service({ sub: sub({ status }) }).get(ORG, "kyb");
      assert.deepEqual([e.status, e.planCode, e.features], [status, "kyb_starter_monthly", {}], status);
    }
  });

  it('says status "none" when the organisation has no subscription to this product', async () => {
    const e = await service({ sub: null }).get(ORG, "kyb");
    assert.deepEqual(e, { status: "none", planCode: null, trialEnd: null, currentPeriodEnd: null, features: {} });
  });

  it("looks up exactly the organisation and product asked for (subscriptions are never shared between organisations)", async () => {
    const seen: string[][] = [];
    const repo = {
      organisationStatus: async () => "active",
      productExists: async () => true,
      currentSubscription: async (o: string, p: string) => (seen.push([o, p]), null),
    } as unknown as EntitlementsRepository;
    await new EntitlementsService(repo).get(ORG, "kyb");
    assert.deepEqual(seen, [[ORG, "kyb"]]);
  });

  it('gives status "none" to a suspended or closed organisation, even with an active subscription', async () => {
    for (const org of ["suspended", "closed"]) {
      const e = await service({ org, sub: sub() }).get(ORG, "kyb");
      assert.deepEqual([e.status, e.planCode, e.features], ["none", null, {}], org);
    }
  });

  it("reports the end of access for a subscription that will not renew", async () => {
    const e = await service({ sub: sub({ cancelAtPeriodEnd: true }) }).get(ORG, "kyb");
    assert.deepEqual([e.status, e.currentPeriodEnd], ["active", new Date("2027-01-01")]);
  });

  it("404s for an unknown organisation or product, so a typo is not mistaken for 'not subscribed'", async () => {
    await assert.rejects(service({ org: null }).get(ORG, "kyb"), NotFoundException);
    await assert.rejects(service({ product: false }).get(ORG, "nope"), NotFoundException);
  });
});

describe("query DTO", () => {
  const parse = (q: object) => EntitlementsQueryDto.schema.parse(q);
  it("needs an organisation uuid and a product code", () => {
    assert.deepEqual(parse({ orgId: ORG, product: "kyb" }), { orgId: ORG, product: "kyb" });
    assert.throws(() => parse({ product: "kyb" }));
    assert.throws(() => parse({ orgId: "nope", product: "kyb" }));
    assert.throws(() => parse({ orgId: ORG, product: "KYB; DROP" }));
  });
});

describe("EntitlementsController", () => {
  const ctl = new EntitlementsController(service({ sub: sub() }));
  const q = { orgId: ORG, product: "kyb" };
  const caller = (over: Partial<AuthUser>): AuthUser => ({ id: "x", realm: "customer", roles: [], ...over });

  it("answers a service token", async () => {
    assert.equal((await ctl.get(q, caller({ azp: "kyb-api" }))).status, "active");
  });

  it("refuses a person's token, an unknown client and an admin token", () => {
    assert.throws(() => ctl.get(q, caller({ azp: "kyb-api", email: "a@b.c" })), ForbiddenException);
    assert.throws(() => ctl.get(q, caller({ azp: "kyb-web" })), ForbiddenException);
    assert.throws(() => ctl.get(q, caller({ realm: "admin", azp: "kyb-api" })), ForbiddenException);
  });
});
