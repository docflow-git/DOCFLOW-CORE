import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { accessStatus, BEST_SUBSCRIPTION_ORDER, isLiveAccess } from "./access-status";
import { AccessQueryDto, OrganisationAccessController } from "./organisation-access.controller";
import { OrganisationAccessRepository, type OrganisationAccessRow } from "./organisation-access.repository";
import { OrganisationAccessService, toOwned } from "./organisation-access.service";

const ORG = "0b9c6c1e-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-10T12:00:00Z");
const FUTURE = new Date("2026-12-24T12:00:00Z");
const PAST = new Date("2026-12-01T12:00:00Z");

const row = (over: Partial<OrganisationAccessRow> = {}): OrganisationAccessRow => ({
  orgId: ORG, orgStatus: "active", ownerUserId: "user-1", productExists: true,
  subscriptionId: "s1", status: "active", trialEnd: null, currentPeriodEnd: FUTURE, features: {},
  planId: "plan-1", planCode: "kyb_starter", planName: "Starter", maxUsers: 5, ...over,
});

/** A service over a fake repository that answers `find` with `r` and records what was asked. */
function service(r: OrganisationAccessRow | null) {
  const asked: unknown[][] = [];
  const repo = { find: async (...a: unknown[]) => (asked.push(a), r) } as unknown as OrganisationAccessRepository;
  return { svc: new OrganisationAccessService(repo), asked };
}

describe("GET /v1/organisations/:id/access", () => {
  it("active: owner, plan, seat limit and the end of the paid period", async () => {
    const a = await service(row()).svc.access(ORG, "kyb", NOW);
    assert.deepEqual(a, {
      exists: true, product: "kyb", ownerUserId: "user-1", organisationStatus: "active",
      subscription: { status: "active", planId: "plan-1", planName: "Starter", maxUsers: 5, endsAt: FUTURE },
    });
  });

  it("past_due counts as active (Stripe is still retrying); a NULL seat limit means unlimited", async () => {
    const a = await service(row({ status: "past_due", maxUsers: null })).svc.access(ORG, "kyb", NOW);
    assert.deepEqual([a.subscription.status, a.subscription.maxUsers], ["active", null]);
  });

  it("trialing: endsAt is the trial end", async () => {
    const a = await service(row({ status: "trialing", trialEnd: FUTURE, currentPeriodEnd: null })).svc.access(ORG, "kyb", NOW);
    assert.deepEqual([a.subscription.status, a.subscription.endsAt], ["trialing", FUTURE]);
  });

  it("expired: a Core trial past its end (the row stays 'trialing'), and canceled, unpaid or paused subscriptions", async () => {
    const trial = await service(row({ status: "trialing", trialEnd: PAST, currentPeriodEnd: null })).svc.access(ORG, "kyb", NOW);
    assert.deepEqual([trial.subscription.status, trial.subscription.endsAt], ["expired", PAST]);
    for (const status of ["canceled", "unpaid", "paused"] as const) {
      assert.equal((await service(row({ status })).svc.access(ORG, "kyb", NOW)).subscription.status, "expired", status);
    }
  });

  it("pending: started without a trial, or a checkout not paid yet", async () => {
    for (const status of ["incomplete", "incomplete_expired"] as const) {
      assert.equal((await service(row({ status, currentPeriodEnd: null })).svc.access(ORG, "kyb", NOW)).subscription.status, "pending", status);
    }
  });

  it("none for a product the organisation has not started: it still exists (organisations are shared)", async () => {
    const empty = row({ subscriptionId: null, status: null, currentPeriodEnd: null, planId: null, planCode: null, planName: null, maxUsers: null });
    const a = await service(empty).svc.access(ORG, "workspace", NOW);
    assert.deepEqual(a, {
      exists: true, product: "workspace", ownerUserId: "user-1", organisationStatus: "active",
      subscription: { status: "none", planId: null, planName: null, maxUsers: null, endsAt: null },
    });
  });

  it("unknown organisation, or a closed one: exists false, no owner", async () => {
    for (const r of [null, row({ orgStatus: "closed" })]) {
      const a = await service(r).svc.access(ORG, "kyb", NOW);
      assert.deepEqual([a.exists, a.ownerUserId, a.subscription.status], [false, null, "none"]);
    }
  });

  it("a suspended organisation exists but gets no access", async () => {
    const a = await service(row({ orgStatus: "suspended" })).svc.access(ORG, "kyb", NOW);
    assert.deepEqual([a.exists, a.organisationStatus, a.subscription.status], [true, "suspended", "none"]);
  });

  it("asks for exactly the organisation and product requested", async () => {
    const { svc, asked } = service(row());
    await svc.access(ORG, "kyb", NOW);
    assert.deepEqual(asked, [[ORG, "kyb"]]);
  });

  describe("controller", () => {
    const ctl = new OrganisationAccessController(service(row()).svc);
    const caller = (over: Partial<AuthUser>): AuthUser => ({ id: "x", realm: "customer", roles: [], ...over });

    it("answers a product's service token", async () => {
      assert.equal((await ctl.get(ORG, { product: "kyb" }, caller({ azp: "kyb-api" }))).exists, true);
    });

    it("rejects a user token (even the owner's, even from the product's client), an unknown client and an admin token", () => {
      assert.throws(() => ctl.get(ORG, { product: "kyb" }, caller({ azp: "kyb-api", email: "owner@acme.ae" })), ForbiddenException);
      assert.throws(() => ctl.get(ORG, { product: "kyb" }, caller({ azp: "kyb-web", email: "owner@acme.ae" })), ForbiddenException);
      assert.throws(() => ctl.get(ORG, { product: "kyb" }, caller({ azp: "store-web" })), ForbiddenException);
      assert.throws(() => ctl.get(ORG, { product: "kyb" }, caller({ realm: "admin", azp: "kyb-api" })), ForbiddenException);
    });

    it("needs a product code", () => {
      assert.throws(() => AccessQueryDto.schema.parse({}));
      assert.throws(() => AccessQueryDto.schema.parse({ product: "KYB;" }));
    });
  });
});

describe("OrganisationAccessRepository: one query, no N+1", () => {
  function repo() {
    const sqls: string[] = [];
    const ds = { query: async (sql: string) => (sqls.push(sql), []) } as unknown as DataSource;
    return { repo: new OrganisationAccessRepository(ds), sqls };
  }

  it("find: the organisation, its subscription for the product and the plan in one statement", async () => {
    const { repo: r, sqls } = repo();
    assert.equal(await r.find(ORG, "kyb"), null);
    assert.equal(sqls.length, 1);
    assert.match(sqls[0]!, /LEFT JOIN LATERAL[\s\S]*LIMIT 1\) s ON true[\s\S]*LEFT JOIN plans/);
    assert.match(sqls[0]!, /seats_included AS "maxUsers"/);
    assert.doesNotMatch(sqls[0]!, /created_from_product/);
  });

  it("listOwned: all the owner's organisations with every product's best subscription, in one statement", async () => {
    const { repo: r, sqls } = repo();
    await r.listOwned("user-1");
    assert.equal(sqls.length, 1);
    assert.match(sqls[0]!, /DISTINCT ON \(s\.product_code\)/);
    assert.match(sqls[0]!, /owner_user_id = \$1 AND o\.status <> 'closed'/);
  });

  it("prefers a paid subscription, then a trial, over a checkout still waiting for payment", () => {
    // The Core trial and an incomplete paid checkout can be live together: the trial must win until the payment goes through.
    const rank = (s: string) => BEST_SUBSCRIPTION_ORDER.indexOf(`'${s}'`);
    assert.ok(rank("active") < rank("trialing") && rank("trialing") < rank("incomplete"));
  });
});

describe("owned organisations (by-sub, /v1/me/organisations)", () => {
  const owned = {
    id: "o1", publicCode: "ORG-1", name: "Acme", status: "active", createdAt: NOW,
    products: [{ code: "kyb", name: "KYB", status: "trialing" as const, trialEnd: FUTURE.toISOString(), currentPeriodEnd: null }],
  };
  it("gives the requested product's status, or none when it was not started", () => {
    assert.equal(toOwned(owned, "kyb", NOW).subscriptionStatus, "trialing");
    assert.equal(toOwned(owned, "workspace", NOW).subscriptionStatus, "none");
    assert.equal(toOwned(owned, undefined, NOW).subscriptionStatus, undefined);
    assert.deepEqual(toOwned(owned, undefined, NOW).products[0], { code: "kyb", name: "KYB", status: "trialing", endsAt: FUTURE });
  });
});

describe("accessStatus", () => {
  it("maps every subscription status", () => {
    const cases: [Parameters<typeof accessStatus>[0], Date | null, string][] = [
      [null, null, "none"], ["active", null, "active"], ["past_due", null, "active"], ["trialing", FUTURE, "trialing"],
      ["trialing", null, "trialing"], ["trialing", PAST, "expired"], ["incomplete", null, "pending"], ["incomplete_expired", null, "pending"],
      ["canceled", null, "expired"], ["unpaid", null, "expired"], ["paused", null, "expired"],
    ];
    for (const [status, trialEnd, expected] of cases) assert.equal(accessStatus(status, trialEnd, NOW), expected, `${status}`);
  });
});

describe("isLiveAccess", () => {
  it("live = trial not over, active or past_due (grace); nothing else", () => {
    const live: [Parameters<typeof accessStatus>[0], Date | null, boolean][] = [
      ["active", null, true], ["past_due", null, true], ["trialing", FUTURE, true], ["trialing", null, true],
      ["trialing", PAST, false], ["incomplete", null, false], ["incomplete_expired", null, false],
      ["canceled", null, false], ["unpaid", null, false], ["paused", null, false], [null, null, false],
    ];
    for (const [status, trialEnd, expected] of live) assert.equal(isLiveAccess(accessStatus(status, trialEnd, NOW)), expected, `${status}`);
  });
});
