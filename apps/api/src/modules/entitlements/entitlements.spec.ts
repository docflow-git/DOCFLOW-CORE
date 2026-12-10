import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.types";
import { EntitlementsController } from "./entitlements.controller";
import { EntitlementsQueryDto } from "./entitlements.dto";
import type { OrganisationAccessRepository, OrganisationAccessRow } from "../access/organisation-access.repository";
import { EntitlementsService } from "./entitlements.service";

const ORG = "0b9c6c1e-0000-4000-8000-000000000001";
const FEATURES = { kys_suppliers: true, max_suppliers: 50 };
type SubPart = Pick<OrganisationAccessRow, "status" | "features" | "trialEnd" | "currentPeriodEnd" | "planCode" | "planName">;
const sub = (over: Partial<SubPart> = {}): SubPart => ({
  status: "active", features: FEATURES, trialEnd: null, currentPeriodEnd: new Date("2027-01-01"),
  planCode: "kyb_starter_monthly", planName: "Starter", ...over,
});

/** The shared access query, faked: one row with the organisation, the product check and the subscription that counts. */
function row(opts: { org?: string | null; product?: boolean; sub?: SubPart | null }): OrganisationAccessRow | null {
  if (opts.org === null) return null;
  const s = opts.sub ?? null;
  return {
    orgId: ORG, orgStatus: (opts.org ?? "active") as OrganisationAccessRow["orgStatus"], ownerUserId: "u1", productExists: opts.product ?? true,
    subscriptionId: s ? "s1" : null, status: s?.status ?? null, trialEnd: s?.trialEnd ?? null, currentPeriodEnd: s?.currentPeriodEnd ?? null,
    features: s?.features ?? null, planId: s ? "p1" : null, planCode: s?.planCode ?? null, planName: s?.planName ?? null, maxUsers: 5,
  };
}

function service(opts: { org?: string | null; product?: boolean; sub?: SubPart | null }) {
  const repo = { find: async () => row(opts) } as unknown as OrganisationAccessRepository;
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
    const repo = { find: async (o: string, p: string) => (seen.push([o, p]), row({})) } as unknown as OrganisationAccessRepository;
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
    const e = await service({ sub: sub() }).get(ORG, "kyb");
    assert.deepEqual([e.status, e.currentPeriodEnd], ["active", new Date("2027-01-01")]);
  });

  it("gives no features once a Core trial is past its trial end (the row stays trialing)", async () => {
    const e = await service({ sub: sub({ status: "trialing", trialEnd: new Date("2026-01-01") }) }).get(ORG, "kyb", new Date("2026-02-01"));
    assert.deepEqual([e.status, e.features], ["trialing", {}]);
  });

  it('says "none" for an ended subscription (canceled, incomplete_expired)', async () => {
    for (const status of ["canceled", "incomplete_expired"] as const) {
      assert.equal((await service({ sub: sub({ status }) }).get(ORG, "kyb")).status, "none", status);
    }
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
