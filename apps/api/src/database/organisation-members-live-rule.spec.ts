import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { config } from "dotenv";
import { Client } from "pg";
import { accessStatus, BEST_SUBSCRIPTION_ORDER, isLiveAccess } from "../modules/access/access-status";
import { SUBSCRIPTION_STATUSES } from "../modules/subscriptions/subscription.entity";
import { BEST_SUBSCRIPTION_ORDER_SQL, LIVE_SUBSCRIPTION_SQL } from "./migrations/1764232000000-OrganisationMembers";
import { OWNER_TRIGGER_BEST_ORDER_SQL, OWNER_TRIGGER_LIVE_SQL } from "./migrations/1764232300000-OrgOwnerMemberTrigger";

// The OrganisationMembers migration keeps a frozen SQL copy of the app's "live" rule (migrations never import app code).
// These tests say when the two drift apart. The SQL is evaluated by Postgres itself: needs DATABASE_URL (apps/api/.env),
// otherwise the SQL test is skipped. Only a SELECT over literal values is run: nothing is read from or written to tables.
config({ path: ".env" });
const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

describe("OrganisationMembers migration: frozen rules", () => {
  it("BEST_SUBSCRIPTION_ORDER_SQL is the app's BEST_SUBSCRIPTION_ORDER", () => {
    assert.equal(squash(BEST_SUBSCRIPTION_ORDER_SQL), squash(BEST_SUBSCRIPTION_ORDER));
  });

  it("the owner-row trigger (OrgOwnerMemberTrigger) uses the same frozen rules", () => {
    assert.equal(squash(OWNER_TRIGGER_BEST_ORDER_SQL), squash(BEST_SUBSCRIPTION_ORDER));
    assert.equal(squash(OWNER_TRIGGER_LIVE_SQL), squash(LIVE_SUBSCRIPTION_SQL));
  });

  it("LIVE_SUBSCRIPTION_SQL agrees with isLiveAccess(accessStatus()) for every status and trial end", { skip: !url && "no DATABASE_URL" }, async () => {
    const now = Date.now();
    const trialEnds = [null, new Date(now + 86_400_000), new Date(now - 86_400_000)];
    const cases = SUBSCRIPTION_STATUSES.flatMap((status) => trialEnds.map((trialEnd) => ({ status, trialEnd })));

    const db = new Client({ connectionString: url, ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false });
    await db.connect();
    try {
      const { rows } = await db.query<{ i: number; live: boolean }>(
        `SELECT s.i, ${LIVE_SUBSCRIPTION_SQL} AS live
           FROM unnest($1::int[], $2::text[], $3::timestamptz[]) AS s(i, status, trial_end)
          ORDER BY s.i`,
        [cases.map((_, i) => i), cases.map((c) => c.status), cases.map((c) => c.trialEnd)],
      );
      assert.equal(rows.length, cases.length);
      for (const { i, live } of rows) {
        const c = cases[i]!;
        const expected = isLiveAccess(accessStatus(c.status, c.trialEnd, new Date(now)));
        assert.equal(live, expected, `${c.status}, trial_end ${c.trialEnd?.toISOString() ?? "NULL"}`);
      }
    } finally {
      await db.end();
    }
  });
});
