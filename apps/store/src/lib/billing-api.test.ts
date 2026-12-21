import { beforeEach, describe, expect, it, vi } from "vitest";

const authFetch = vi.fn();
vi.mock("./keycloak", () => ({ authFetch: (...a: unknown[]) => authFetch(...a), getKeycloak: vi.fn() }));

import { createQuote, normaliseAmount, placeOrder, RECEIPT_MAX_BYTES, uploadReceipt, validateReceipt } from "./billing-api";

const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });

describe("receipt rules mirrored from Core", () => {
  it("accepts PDF, PNG and JPG within the limit", () => {
    for (const type of ["application/pdf", "image/png", "image/jpeg"]) expect(validateReceipt({ name: "r", type, size: 1000 })).toBeNull();
  });
  it("rejects other types", () => {
    expect(validateReceipt({ name: "r.exe", type: "application/x-msdownload", size: 10 })).toMatch(/PDF, PNG or JPG/);
    expect(validateReceipt({ name: "r.svg", type: "image/svg+xml", size: 10 })).toMatch(/PDF, PNG or JPG/);
  });
  it("rejects empty and oversize files", () => {
    expect(validateReceipt({ name: "r", type: "image/png", size: 0 })).toMatch(/empty/);
    expect(validateReceipt({ name: "r", type: "image/png", size: RECEIPT_MAX_BYTES + 1 })).toMatch(/too large/);
    expect(validateReceipt({ name: "r", type: "image/png", size: RECEIPT_MAX_BYTES })).toBeNull();
  });
});

describe("amounts typed by the customer", () => {
  it("normalises to the form Core accepts", () => {
    expect(normaliseAmount("1250")).toBe("1250.00");
    expect(normaliseAmount("1,250.5")).toBe("1250.50");
    expect(normaliseAmount(" 99.99 ")).toBe("99.99");
  });
  it("rejects anything else", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1e3", "12345678901"]) expect(normaliseAmount(bad)).toBeNull();
  });
});

describe("requests", () => {
  beforeEach(() => authFetch.mockReset());
  it("a quote request carries ids and the coupon code only", async () => {
    authFetch.mockResolvedValue(ok({ quoteId: "q" }));
    await createQuote("org-1", [{ planId: "p", modules: [], addons: [], fees: [] }], { couponCode: " SAVE10 " });
    const [url, init] = authFetch.mock.calls[0]!;
    expect(url).toBe("/api/v1/billing/quotes");
    const body = JSON.parse(init.body);
    expect(body).toEqual({ customerId: "org-1", items: [{ planId: "p", modules: [], addons: [], fees: [] }], couponCode: "SAVE10", useWallet: true });
  });
  it("an order request sends the quote id, the method and an idempotency key", async () => {
    authFetch.mockResolvedValue(ok({ id: "o" }));
    await placeOrder("q1", "card", "key-123456789012345");
    const [, init] = authFetch.mock.calls[0]!;
    expect(JSON.parse(init.body)).toEqual({ quoteId: "q1", paymentMethod: "card" });
    expect(init.headers["Idempotency-Key"]).toBe("key-123456789012345");
  });
  it("a receipt upload is multipart with the file and the claimed amount", async () => {
    authFetch.mockResolvedValue(ok({ receiptId: "r" }));
    const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "r.pdf", { type: "application/pdf" });
    await uploadReceipt("pf1", file, { claimedAmount: "100.00", claimedReference: " DFP-1 " });
    const [url, init] = authFetch.mock.calls[0]!;
    expect(url).toBe("/api/v1/billing/proformas/pf1/receipt");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("claimedAmount")).toBe("100.00");
    expect((init.body as FormData).get("claimedReference")).toBe("DFP-1");
    expect(init.headers).toBeUndefined(); // the browser sets the multipart boundary
  });
});
