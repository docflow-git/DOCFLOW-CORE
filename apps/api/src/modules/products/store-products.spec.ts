import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotFoundException } from "@nestjs/common";
import { ProductsService } from "./products.service";

/** Minimal stand-in for the repository: one product, and the "longest trial among buyable plans" answer. */
function service(product: object | null, planDays: number | null) {
  const repo = { findOne: async () => product };
  const ds = { query: async () => [{ days: planDays }] };
  return new ProductsService(repo as never, ds as never);
}
const kyb = { code: "kyb", name: "DocFlow KYB", tagline: "Know your business", status: "active", defaultTrialDays: 14, internalApiUrl: "http://secret", keycloakClientId: "kyb-web" };

describe("getStoreProduct", () => {
  it("returns only the public fields, with the trial", async () => {
    assert.deepEqual(await service(kyb, 14).getStoreProduct("kyb"), { code: "kyb", name: "DocFlow KYB", tagline: "Know your business", freeTrial: { available: true, days: 14 } });
  });
  it("says no trial when the longest trial is 0 days", async () => {
    assert.deepEqual((await service(kyb, 0).getStoreProduct("kyb")).freeTrial, { available: false, days: 0 });
  });
  it("falls back to the product default when no plan is buyable yet", async () => {
    assert.deepEqual((await service({ ...kyb, defaultTrialDays: 7, status: "coming_soon" }, null).getStoreProduct("kyb")).freeTrial, { available: true, days: 7 });
  });
  it("404s for an unknown or retired product and for a malformed code", async () => {
    await assert.rejects(service(null, null).getStoreProduct("nope"), NotFoundException);
    await assert.rejects(service(kyb, 0).getStoreProduct("KYB; DROP"), NotFoundException);
  });
});
