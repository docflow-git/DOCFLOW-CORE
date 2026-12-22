"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Building2, CreditCard, Lock, RefreshCw, Tag, Wallet } from "lucide-react";
import { cn } from "@docflow/ui";
import { ApiError } from "@/lib/account";
import { getWallet, placeOrder, type ConfirmResult, type PlacedOrderResult, type Quote, type WalletSummary } from "@/lib/billing-api";
import { clearCart, removeFromCart, useCart } from "@/lib/cart";
import { aed, dateLabel, isZero } from "@/lib/format";
import { useCurrentOrg } from "@/lib/orgs";
import { quoteErrorMessage, useQuote } from "@/lib/use-quote";
import { CardForm } from "./card-form";
import { EmptyCart, ErrorBlock, LoadingBlock, MY_PRODUCTS, QuoteTotals, STEPS } from "./checkout-parts";
import { btnOutline, btnPrimary, InfoStrip, inputClass, Panel, PurchaseFrame, Split, textLink } from "./ui";

/** Why a quote or order failed, in words a customer can act on. */
function problem(e: unknown) {
  if (e instanceof ApiError && e.code === "ALREADY_SUBSCRIBED") {
    return { title: "You already have this product", message: e.message, action: <Link href="/subscriptions" className={btnPrimary}>Manage subscriptions</Link> };
  }
  return { title: "We could not price your cart", message: quoteErrorMessage(e), action: null };
}

function OrderSummary({ org, quote, children }: { org: string; quote: Quote; children?: React.ReactNode }) {
  return (
    <Panel title="Order summary" subtitle={org ? `For ${org}` : undefined}>
      <QuoteTotals quote={quote} />
      <p className="m-0 mt-3 text-xs text-muted-foreground">Amounts are calculated by DocFlow. Quote valid until {new Date(quote.expiresAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.</p>
      {children && <div className="mt-5">{children}</div>}
    </Panel>
  );
}

const intervalWord = (i: "month" | "year") => (i === "year" ? "Annual" : "Monthly");

/* ---------- Cart ---------- */

export function CartPage() {
  const cart = useCart();
  const current = useCurrentOrg();
  const q = useQuote(cart.entries, current?.id, "", true);
  const empty = cart.entries.length === 0;
  const quote = q.state.status === "ready" ? q.state.quote : null;

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Cart" }]} title="Your cart" subtitle="One cart for every DocFlow product of the selected organization." steps={STEPS} current={0}>
      {empty ? <EmptyCart /> : !current ? <LoadingBlock>Loading your organization…</LoadingBlock> : q.state.status === "loading" || q.state.status === "idle" ? <LoadingBlock>Pricing your cart…</LoadingBlock> : q.state.status === "error" ? (
        <ErrorBlock {...problem(q.state.error)} onRetry={q.reload}>
          {problem(q.state.error).action}
          <button type="button" className={btnOutline} onClick={clearCart}>Empty cart</button>
        </ErrorBlock>
      ) : !quote ? (
        <>
          {q.dropped.map((d) => <InfoStrip key={d.entry.productCode} icon={<RefreshCw />} tone="warning">{d.entry.productCode}: {d.reason} <button type="button" className={textLink} onClick={() => removeFromCart(d.entry.productCode)}>Remove</button></InfoStrip>)}
          <EmptyCart />
        </>
      ) : (
        <Split
          main={
            <>
              {q.dropped.map((d) => <InfoStrip key={d.entry.productCode} icon={<RefreshCw />} tone="warning">{d.entry.productCode}: {d.reason} It was left out of this price. <button type="button" className={textLink} onClick={() => removeFromCart(d.entry.productCode)}>Remove</button></InfoStrip>)}
              <Panel title="Cart" subtitle={current.name}>
                <div className="overflow-x-auto rounded-2xl border border-border">
                  <table className="w-full min-w-[620px] border-collapse text-sm">
                    <thead>
                      <tr className="bg-muted text-left text-xs text-muted-foreground">
                        <th className="px-4 py-3 font-normal">Product</th>
                        <th className="px-4 py-3 font-normal">Selection</th>
                        <th className="px-4 py-3 font-normal">Billing</th>
                        <th className="px-4 py-3 text-right font-normal">AED, excl. VAT</th>
                        <th className="px-4 py-3"><span className="sr-only">Action</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {quote.items.flatMap((it) => it.lines.map((l, i) => (
                        <tr key={`${it.productCode}-${i}`} className="border-t border-border">
                          <td className="px-4 py-3 font-medium">{i === 0 ? it.planName : ""}</td>
                          <td className="px-4 py-3">{l.name}{l.quantity > 1 ? ` × ${l.quantity}` : ""}<p className="m-0 text-xs text-muted-foreground">{l.type === "plan" ? "Plan" : l.type === "fee" ? "One-time fee" : l.type === "module" ? "Module" : "Add-on"}</p></td>
                          <td className="px-4 py-3">{l.type === "fee" ? "One-time" : intervalWord(it.interval)}</td>
                          <td className="px-4 py-3 text-right font-medium">{aed(l.amount, true)}</td>
                          <td className="px-4 py-3 text-right">
                            {i === 0 && <button type="button" onClick={() => removeFromCart(it.productCode)} className="bg-transparent text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive">Remove</button>}
                          </td>
                        </tr>
                      )))}
                    </tbody>
                  </table>
                </div>
                <p className="m-0 mt-4 text-xs text-muted-foreground">Monthly, annual and one-time charges are priced by DocFlow. Change a product from My Products.</p>
              </Panel>
            </>
          }
          aside={
            <OrderSummary org={current.name} quote={quote}>
              <Link href="/products/checkout" className={cn(btnPrimary, "h-11 w-full")}>Review and pay <ArrowRight className="size-4" aria-hidden /></Link>
              <Link href="/products" className={cn(btnOutline, "mt-3 h-11 w-full")}>Continue shopping</Link>
            </OrderSummary>
          }
        />
      )}
    </PurchaseFrame>
  );
}

/* ---------- Review and pay ---------- */

function MethodCard({ on, onClick, icon, title, text }: { on: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn("flex flex-1 items-start gap-3 rounded-xl p-4 text-left", on ? "border-2 border-primary bg-info-soft" : "border border-border bg-white hover:bg-muted")}>
      <span className="mt-0.5 text-primary [&_svg]:size-4" aria-hidden>{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}

/** Promo code box. It is only rendered once Core has priced the cart, i.e. when Core can validate a code. */
function PromoField({ applied, error, busy, onApply, onClear }: { applied: string; error: string | null; busy: boolean; onApply: (code: string) => void; onClear: () => void }) {
  const [code, setCode] = useState("");
  return (
    <div>
      <label htmlFor="promo" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium"><Tag className="size-4 text-primary" aria-hidden /> Promotional code</label>
      {applied ? (
        <p className="m-0 flex items-center justify-between rounded-xl bg-success-soft px-3 py-2.5 text-sm text-success">
          <span>Code applied</span>
          <button type="button" className={textLink} onClick={() => { setCode(""); onClear(); }}>Remove</button>
        </p>
      ) : (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) onApply(code.trim()); }}>
          <input id="promo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter a code" autoComplete="off" spellCheck={false} maxLength={60} className={inputClass} />
          <button type="submit" className={cn(btnOutline, "h-11 px-4")} disabled={!code.trim() || busy}>Apply</button>
        </form>
      )}
      {error && <p role="alert" className="m-0 mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

export function ReviewAndPay() {
  const router = useRouter();
  const cart = useCart();
  const current = useCurrentOrg();
  const [coupon, setCoupon] = useState("");
  const [useWallet, setUseWallet] = useState(true);
  const q = useQuote(cart.entries, current?.id, coupon, useWallet);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [method, setMethod] = useState<"card" | "bank_transfer">("card");
  const [agreed, setAgreed] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  /** The card session. Held in state only: the client secret is never stored, logged or put in a URL. */
  const [session, setSession] = useState<{ orderId: string; clientSecret: string } | null>(null);
  // One idempotency key per quote: a double click or retry of the same quote returns the same order, never a second one.
  const keys = useRef(new Map<string, string>());

  useEffect(() => {
    if (!current) return;
    let alive = true;
    getWallet(current.id).then((w) => alive && setWallet(w)).catch(() => alive && setWallet(null));
    return () => { alive = false; };
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const quote = q.state.status === "ready" ? q.state.quote : null;
  const walletAvailable = wallet && !isZero(wallet.available);

  const finish = (orderId: string) => { clearCart(); router.push(`/products/checkout/complete?order=${encodeURIComponent(orderId)}`); };

  const place = async () => {
    if (!quote || placing) return;
    setPlacing(true); setPlaceError(null);
    const key = keys.current.get(quote.quoteId) ?? crypto.randomUUID();
    keys.current.set(quote.quoteId, key);
    try {
      const order: PlacedOrderResult = await placeOrder(quote.quoteId, method, key);
      const { clientSecret, ...view } = order;
      if (view.paymentMethod === "card" && clientSecret && view.status === "pending_payment") { setSession({ orderId: view.id, clientSecret }); return; }
      if (view.paymentMethod === "bank_transfer" && view.proformaId) { clearCart(); router.push(`/products/checkout/bank-transfer?proforma=${encodeURIComponent(view.proformaId)}`); return; }
      finish(view.id); // nothing to pay (wallet covered it), or Core already marked it paid
    } catch (e) {
      setPlaceError(e instanceof ApiError && e.code === "QUOTE_STALE" ? `${e.message} The total below is up to date.` : quoteErrorMessage(e));
      if (e instanceof ApiError && ["QUOTE_STALE", "QUOTE_EXPIRED", "QUOTE_USED", "WALLET_INSUFFICIENT"].includes(e.code ?? "")) q.reload();
    } finally {
      setPlacing(false);
    }
  };

  const onCardDone = (r: ConfirmResult) => finish(r.id);
  const due = quote?.dueNow ?? "0";
  const nothingDue = quote ? isZero(quote.dueNow) : false;

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Cart", href: "/products/cart" }, { label: "Review and pay" }]} title="Review and pay" subtitle={current ? `Payment and renewal for ${current.name}, in one place.` : undefined} steps={STEPS} current={session ? 2 : 1}>
      {cart.entries.length === 0 && !session ? <EmptyCart /> : !current ? <LoadingBlock>Loading your organization…</LoadingBlock> : q.state.status === "error" ? (
        <ErrorBlock {...problem(q.state.error)} onRetry={q.reload}>{problem(q.state.error).action}</ErrorBlock>
      ) : !quote ? <LoadingBlock>{q.state.status === "empty" ? "Nothing in your cart can be bought right now." : "Pricing your cart…"}</LoadingBlock> : (
        <Split
          main={
            <>
              {q.dropped.map((d) => <InfoStrip key={d.entry.productCode} icon={<RefreshCw />} tone="warning">{d.entry.productCode}: {d.reason} It is not in this total.</InfoStrip>)}
              {session ? (
                <Panel title="Card payment" subtitle="Confirm your card once. It is used for every product in this order.">
                  <CardForm clientSecret={session.clientSecret} orderId={session.orderId} payLabel={`Pay ${aed(due, true)}`} onDone={onCardDone} />
                </Panel>
              ) : (
                <>
                  <Panel title="Billing details">
                    <p className="m-0 text-sm text-muted-foreground">Your invoice goes to the billing contact of <strong className="font-medium">{current.name}</strong>. Update the legal name, TRN and address in <Link href="/organizations" className={textLink}>My Organizations</Link>.</p>
                  </Panel>

                  <Panel title="Payment method">
                    <div role="radiogroup" aria-label="Payment method" className="flex flex-col gap-3 sm:flex-row">
                      <MethodCard on={method === "card"} onClick={() => setMethod("card")} icon={<CreditCard />} title="Card payment" text="Confirmed straight away. Products activate automatically." />
                      <MethodCard on={method === "bank_transfer"} onClick={() => setMethod("bank_transfer")} icon={<Building2 />} title="Bank transfer" text="Pay against a proforma invoice. Activation after we verify the funds." />
                    </div>
                    {method === "card" ? (
                      <p className="m-0 mt-4 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden /> You enter your card in Stripe’s secure form on the next step. DocFlow never sees or stores your card number.</p>
                    ) : (
                      <p className="m-0 mt-4 text-xs text-muted-foreground">We issue a proforma invoice with DocFlow’s bank details and a payment reference. Products activate after finance verifies the funds.</p>
                    )}
                  </Panel>

                  <Panel title="Discounts and credit">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <PromoField applied={q.appliedCoupon ? coupon : ""} error={q.couponError} busy={false} onApply={(c) => { q.clearCouponError(); setCoupon(c); }} onClear={() => { setCoupon(""); q.clearCouponError(); }} />
                      {walletAvailable && (
                        <div>
                          <p className="mb-1.5 mt-0 flex items-center gap-1.5 text-sm font-medium"><Wallet className="size-4 text-primary" aria-hidden /> Wallet credit</p>
                          <label className="flex items-start gap-2 text-sm">
                            <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                            <span>Use my wallet credit ({aed(wallet!.available, true)} available)</span>
                          </label>
                        </div>
                      )}
                    </div>
                    <InfoStrip icon={<RefreshCw />} className="mt-4 text-xs">Subscriptions renew at the end of each billing period. Cancel any time from Subscriptions.</InfoStrip>
                    <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed">
                      <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                      <span>I agree that my subscriptions renew as shown, and to the DocFlow Terms and Conditions, the My DocFlow Account Terms and the Privacy Policy.</span>
                    </label>
                  </Panel>
                </>
              )}
            </>
          }
          aside={
            <OrderSummary org={current.name} quote={quote}>
              {!session && (
                <>
                  {placeError && <p role="alert" className="mb-3 mt-0 rounded-xl border border-destructive-border bg-destructive-soft px-3 py-2 text-xs text-destructive">{placeError}</p>}
                  <button type="button" className={cn(btnPrimary, "h-12 w-full")} disabled={!agreed || placing} onClick={place}>
                    {placing ? "Processing…" : nothingDue ? "Confirm order" : method === "card" ? `Continue to card · ${aed(due, true)}` : `Get proforma · ${aed(due, true)}`}
                  </button>
                  <p className="m-0 mt-3 text-center text-xs text-muted-foreground">{agreed ? "You get a tax invoice once payment is confirmed." : "Tick the renewal and terms box to continue."}</p>
                </>
              )}
              {session && <p className="m-0 text-xs text-muted-foreground">Order placed. Your products activate once the card is confirmed. Quote valid until {dateLabel(quote.expiresAt)}.</p>}
            </OrderSummary>
          }
        />
      )}
    </PurchaseFrame>
  );
}

