"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError } from "./account";
import { createQuote, type CartItem, type Quote } from "./billing-api";
import { toQuoteRequest, type CartEntry } from "./cart";
import { useCatalogue } from "./catalogue";

export type QuoteState =
  | { status: "idle" | "loading" | "empty" }
  | { status: "ready"; quote: Quote }
  | { status: "error"; error: Error };

/** What a customer should read for an API error (Core's message when it has one; never a stack or an id). */
export function quoteErrorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return e instanceof Error && e.message ? e.message : "We could not price your cart. Please try again.";
}

export const isCouponError = (e: unknown) => e instanceof ApiError && e.code === "COUPON_INVALID";

/**
 * Asks Core to price the cart (identifiers in, amounts out). Runs again when the cart, organisation, coupon or wallet switch
 * changes. A rejected coupon is reported on its own (`couponError`) and the cart is priced again without it.
 */
export function useQuote(entries: CartEntry[], orgId: string | undefined, couponCode: string, useWallet: boolean) {
  const { catalogue, status: catStatus } = useCatalogue();
  const [state, setState] = useState<QuoteState>({ status: "idle" });
  const [couponError, setCouponError] = useState<string | null>(null);
  const [rejectedCode, setRejectedCode] = useState("");
  const [nonce, setNonce] = useState(0);

  const { items, dropped } = useMemo(() => (catalogue ? toQuoteRequest(entries, catalogue) : { items: [] as CartItem[], dropped: [] }), [entries, catalogue]);
  const code = couponCode.trim() && couponCode.trim() !== rejectedCode ? couponCode.trim() : "";
  const key = useMemo(() => JSON.stringify([orgId, items, code, useWallet, nonce]), [orgId, items, code, useWallet, nonce]);

  useEffect(() => {
    if (!orgId || !catalogue) { setState(catStatus === "error" ? { status: "error", error: new Error("The catalogue could not be loaded.") } : { status: "idle" }); return; }
    if (items.length === 0) { setState({ status: "empty" }); return; }
    let alive = true;
    setState({ status: "loading" });
    createQuote(orgId, items, { couponCode: code || undefined, useWallet })
      .then((quote) => { if (alive) { setState({ status: "ready", quote }); if (code) setCouponError(null); } })
      .catch((e) => {
        if (!alive) return;
        if (code && isCouponError(e)) { setCouponError(quoteErrorMessage(e)); setRejectedCode(code); return; }
        setState({ status: "error", error: e instanceof Error ? e : new Error("Quote failed") });
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, catalogue, catStatus]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { state, dropped, couponError, clearCouponError: () => setCouponError(null), reload, appliedCoupon: state.status === "ready" ? state.quote.coupon : null };
}
