import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import { CheckoutService, trialDaysFor } from "./checkout.service";

describe("trialDaysFor (one free trial per organisation per product)", () => {
  it("gives the plan's trial to an organisation that never had this product", () => {
    assert.equal(trialDaysFor(14, false), 14);
  });
  it("gives no trial once the organisation has had a subscription to the product", () => {
    assert.equal(trialDaysFor(14, true), null);
  });
  it("gives no trial when the plan has none", () => {
    assert.equal(trialDaysFor(0, false), null);
    assert.equal(trialDaysFor(null, false), null);
  });
});

describe("CheckoutService organisation checks", () => {
  /** Only the private lookups are exercised, with a fake database. */
  const service = (rows: unknown[]) => {
    const ds = { query: async () => rows } as unknown as DataSource;
    return new CheckoutService(undefined as never, ds, undefined as never, undefined as never, undefined as never) as unknown as {
      ownedOrganisation(userId: string, orgId: string): Promise<{ id: string }>;
      hadSubscription(orgId: string, product: string): Promise<boolean>;
    };
  };

  it("lets the owner pay for their organisation", async () => {
    const org = { id: "o1", owner_user_id: "u1", status: "active" };
    assert.equal((await service([org]).ownedOrganisation("u1", "o1")).id, "o1");
  });

  it("answers 403 for somebody else's organisation and for an unknown id", async () => {
    await assert.rejects(service([{ id: "o1", owner_user_id: "u2" }]).ownedOrganisation("u1", "o1"), ForbiddenException);
    await assert.rejects(service([]).ownedOrganisation("u1", "o-missing"), ForbiddenException);
  });

  it("knows whether the organisation ever had the product", async () => {
    assert.equal(await service([{ "?column?": 1 }]).hadSubscription("o1", "kyb"), true);
    assert.equal(await service([]).hadSubscription("o1", "kyb"), false);
  });
});
