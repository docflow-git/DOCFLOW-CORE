import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { HISTORY_SQL, PROFORMA_HISTORY_STATUS, transactionHistory } from "./transaction-history";

function fakeDs(rows: Record<string, unknown>[] = []) {
  const calls: { sql: string; params: unknown[] }[] = [];
  return { calls, ds: { query: async (sql: string, params: unknown[]) => { calls.push({ sql, params }); return rows; } } as never };
}

describe("transaction history", () => {
  it("maps the stored proforma statuses to the four customer labels plus expired; approved and void are not listed", () => {
    assert.deepEqual(PROFORMA_HISTORY_STATUS, {
      open: "awaiting_payment", receipt_submitted: "under_review", awaiting_second_approval: "under_review", rejected: "rejected", expired: "expired",
    });
    assert.match(HISTORY_SQL, /p\.status IN \('open', 'receipt_submitted', 'awaiting_second_approval', 'rejected', 'expired'\)/);
    assert.doesNotMatch(HISTORY_SQL, /'approved'|'void'/, "an approved proforma is represented by its paid transaction only");
  });

  it("lists only paid and refunded transactions next to the proformas, renewals included (no kind filter on proformas)", () => {
    assert.match(HISTORY_SQL, /t\.status IN \('paid', 'refunded'\)/);
    assert.doesNotMatch(HISTORY_SQL, /p\.kind\s*=/);
  });

  it("filters, searches, sorts and pages in the one query", async () => {
    const { ds, calls } = fakeDs();
    const r = await transactionHistory(ds, "org-1", { status: "under_review", q: "50%_off", page: "3", pageSize: "10" });
    assert.deepEqual(calls[0].params, ["org-1", "under_review", "%50\\%\\_off%", 10, 20]);
    assert.match(calls[0].sql, /ORDER BY date DESC, id\s+LIMIT \$4 OFFSET \$5/);
    assert.deepEqual(r, { items: [], total: 0, page: 3, pageSize: 10 });
  });

  it("returns the total of the whole filtered list and strips it from the rows", async () => {
    const { ds } = fakeDs([{ id: "a", status: "paid", totalCount: 42 }]);
    const r = await transactionHistory(ds, "org-1", {});
    assert.equal(r.total, 42);
    assert.deepEqual(r.items, [{ id: "a", status: "paid" }]);
  });

  it("refuses an unknown status or a page size over 100", async () => {
    const { ds } = fakeDs();
    await assert.rejects(transactionHistory(ds, "org-1", { status: "approved" }), BadRequestException);
    await assert.rejects(transactionHistory(ds, "org-1", { pageSize: "500" }), BadRequestException);
  });
});
