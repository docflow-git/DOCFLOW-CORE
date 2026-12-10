"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, Building2, Check, CreditCard, Download, FileText, Lock, Percent, RefreshCw, Tag, Upload } from "lucide-react";
import { cn } from "@docflow/ui";
import {
  addMonths, aed, cartLines, cartTotals, clearCart, dateLabel, DOCFLOW_COMPANY, invoiceItems, num, orderProducts, productById,
  readOrder, removeLine, saveOrder, useCart, VAT_RATE, type BillTo, type CartLine, type CartTotals, type PlacedOrder,
} from "@/lib/cart";
import { useSelectedOrg } from "@/lib/orgs";
import { DocFlowLogo } from "../docflow-logo";
import { btnOutline, btnPrimary, inputClass, InfoStrip, Panel, Pill, ProductMark, PurchaseFrame, Split, textLink } from "./ui";

const STEPS = ["Cart", "Review and pay", "Payment", "Done"];
const MY_PRODUCTS = { label: "My Products", href: "/products" };

/* ---------- Order summary (cart + review) ---------- */

function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 text-sm", className)}>
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function OrderSummary({ org, totals, children }: { org: string; totals: CartTotals; children: ReactNode }) {
  const today = new Date();
  return (
    <Panel title="Order summary" subtitle={`For ${org}`}>
      <div className="space-y-2.5">
        {totals.monthly > 0 && <Row strong label="Monthly recurring" value={aed(totals.monthly)} />}
        {totals.annual > 0 && <Row strong label="Annual recurring" value={aed(totals.annual)} />}
        {totals.oneTime > 0 && <Row strong label="One-time" value={aed(totals.oneTime)} />}
        {totals.preorder > 0 && <Row strong label="Workspace pre-order" value="AED 0 today" />}
      </div>
      <div className="mt-4 space-y-2.5 border-t border-border pt-4">
        <Row label="Subtotal" value={aed(totals.subtotal, true)} />
        <Row label={`VAT (${VAT_RATE * 100}%)`} value={aed(totals.vat, true)} />
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
        <span className="text-sm font-medium">Due today</span>
        <span className="text-2xl font-medium">{aed(totals.dueToday, true)}</span>
      </div>
      {(totals.monthly > 0 || totals.annual > 0 || totals.preorder > 0) && (
        <div className="mt-4 space-y-1.5 rounded-xl bg-muted p-3 text-xs">
          <p className="m-0 font-medium uppercase tracking-wide text-muted-foreground">Upcoming payments</p>
          {totals.monthly > 0 && <Row className="text-xs" label={`Next monthly · ${dateLabel(addMonths(today, 1))}`} value={`${aed(totals.monthly)} + VAT`} />}
          {totals.annual > 0 && <Row className="text-xs" label={`Next annual · ${dateLabel(addMonths(today, 12))}`} value={`${aed(totals.annual)} + VAT`} />}
          {totals.preorder > 0 && <Row className="text-xs" label="Workspace · on activation" value={`${aed(totals.preorder)} + VAT / month`} />}
        </div>
      )}
      <div className="mt-5">{children}</div>
    </Panel>
  );
}

function EmptyCart() {
  return (
    <Panel title="Your cart is empty">
      <p className="m-0 mb-4 text-sm text-muted-foreground">Open a product in My Products to add it to your cart.</p>
      <Link href="/products" className={btnPrimary}>Go to My Products</Link>
    </Panel>
  );
}

/* ---------- Unified shopping cart ---------- */

export function CartPage() {
  const cart = useCart();
  const org = useSelectedOrg();
  const lines = cartLines(cart);
  const totals = cartTotals(lines);

  const amount = (l: CartLine) => {
    if (l.key === "suite.included") return <span className="text-success">AED 0</span>;
    if (l.period === "activation") return <span className="text-primary">{num(l.amount)} / month</span>;
    return num(l.amount);
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Cart" }]} title="Your cart" subtitle="One cart for every DocFlow product of the selected organization." steps={STEPS} current={0}>
      {lines.length === 0 ? <EmptyCart /> : (
        <Split
          main={
            <Panel title="Cart" subtitle={org}>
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
                    {lines.map((l) => (
                      <tr key={l.key} className="border-t border-border">
                        <td className="px-4 py-3 font-medium">{productById(l.product).name}</td>
                        <td className="px-4 py-3">
                          <p className="m-0">{l.name}</p>
                          <p className="m-0 text-xs text-muted-foreground">{l.detail}</p>
                        </td>
                        <td className="px-4 py-3">{l.billing}</td>
                        <td className="px-4 py-3 text-right font-medium">{amount(l)}</td>
                        <td className="px-4 py-3 text-right">
                          {l.removable ? (
                            <button type="button" onClick={() => removeLine(l.key)} className="bg-transparent text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive">Remove</button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Required</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="m-0 mt-4 text-xs text-muted-foreground">Monthly, annual, one-time and pre-order charges are kept apart. The Workspace pre-order costs nothing today.</p>
            </Panel>
          }
          aside={
            <OrderSummary org={org} totals={totals}>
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

const EMIRATES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

function Field({ label, htmlFor, icon, children }: { label: string; htmlFor: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">{icon}{label}</label>
      {children}
    </div>
  );
}

function MethodCard({ on, onClick, icon, title, text }: { on: boolean; onClick: () => void; icon: ReactNode; title: string; text: string }) {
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

function CodeField({ id, label, icon, placeholder }: { id: string; label: string; icon: ReactNode; placeholder: string }) {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div>
      <Field label={label} htmlFor={id} icon={icon}>
        <div className="flex gap-2">
          <input id={id} value={code} onChange={(e) => { setCode(e.target.value); setMsg(null); }} placeholder={placeholder} className={inputClass} />
          <button type="button" className={cn(btnOutline, "h-11 px-4")} disabled={!code.trim()} onClick={() => setMsg("This code is not valid.")}>Apply</button>
        </div>
      </Field>
      {msg && <p role="alert" className="m-0 mt-1 text-xs text-destructive">{msg}</p>}
    </div>
  );
}

const newNumber = (prefix: string, digits: number) => `${prefix}-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 10 ** digits)).padStart(digits, "0")}`;

export function ReviewAndPay() {
  const router = useRouter();
  const cart = useCart();
  const org = useSelectedOrg();
  const lines = cartLines(cart);
  const totals = cartTotals(lines);
  const [method, setMethod] = useState<"card" | "bank">("card");
  const [agreed, setAgreed] = useState(false);
  const [paying, setPaying] = useState(false);
  const [bill, setBill] = useState<BillTo>({ name: org, trn: "", email: "", phone: "", emirate: "Dubai", address: "" });
  useEffect(() => setBill((b) => ({ ...b, name: org })), [org]);
  const set = (k: keyof BillTo) => (e: { target: { value: string } }) => setBill((b) => ({ ...b, [k]: e.target.value }));

  const confirm = () => {
    setPaying(true);
    const order: PlacedOrder = {
      number: newNumber("DF", 5),
      proforma: newNumber("PF", 8),
      invoice: newNumber("INV", 6),
      placedAt: new Date().toISOString(),
      method,
      org,
      billTo: bill,
      lines,
      totals,
    };
    // UI only: stands in for Stripe (card) or issuing the proforma invoice (bank transfer).
    window.setTimeout(() => {
      saveOrder(order);
      clearCart();
      router.push(method === "card" ? "/products/checkout/complete" : "/products/checkout/bank-transfer");
    }, 900);
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Cart", href: "/products/cart" }, { label: "Review and pay" }]} title="Review and pay" subtitle={`Billing, payment and renewal for ${org}, in one place.`} steps={STEPS} current={1}>
      {lines.length === 0 ? <EmptyCart /> : (
        <Split
          main={
            <>
              <Panel title="Billing details">
                <p className="m-0 mb-4 text-xs text-muted-foreground">The invoice goes to the organization selected at the top. Edit it in <Link href="/organizations" className={textLink}>My Organizations</Link>.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Legal name" htmlFor="bill-name"><input id="bill-name" value={bill.name} onChange={set("name")} className={inputClass} /></Field>
                  <Field label="TRN, if applicable" htmlFor="bill-trn"><input id="bill-trn" value={bill.trn} onChange={set("trn")} inputMode="numeric" maxLength={15} placeholder="15-digit TRN" className={inputClass} /></Field>
                  <Field label="Billing email" htmlFor="bill-email"><input id="bill-email" type="email" autoComplete="email" value={bill.email} onChange={set("email")} placeholder="accounts@yourcompany.ae" className={inputClass} /></Field>
                  <Field label="Phone" htmlFor="bill-phone"><input id="bill-phone" type="tel" autoComplete="tel" value={bill.phone} onChange={set("phone")} placeholder="+971 4 000 0000" className={inputClass} /></Field>
                  <Field label="Emirate" htmlFor="bill-emirate">
                    <select id="bill-emirate" value={bill.emirate} onChange={set("emirate")} className={inputClass}>{EMIRATES.map((e) => <option key={e}>{e}</option>)}</select>
                  </Field>
                  <Field label="Address" htmlFor="bill-address"><input id="bill-address" autoComplete="street-address" value={bill.address} onChange={set("address")} placeholder="Office, building, area" className={inputClass} /></Field>
                </div>
              </Panel>

              <Panel title="Payment method">
                <div role="radiogroup" aria-label="Payment method" className="flex flex-col gap-3 sm:flex-row">
                  <MethodCard on={method === "card"} onClick={() => setMethod("card")} icon={<CreditCard />} title="Card payment" text="Confirmed straight away. Products activate automatically." />
                  <MethodCard on={method === "bank"} onClick={() => setMethod("bank")} icon={<Building2 />} title="Bank transfer" text="Pay against a proforma invoice. Activation after we verify the funds." />
                </div>
                {method === "card" ? (
                  <>
                    <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_2fr]">
                      <div className="sm:col-span-3"><Field label="Card number" htmlFor="card-number"><input id="card-number" inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" className={inputClass} /></Field></div>
                      <Field label="Expiry" htmlFor="card-exp"><input id="card-exp" autoComplete="cc-exp" placeholder="MM / YY" className={inputClass} /></Field>
                      <Field label="CVC" htmlFor="card-cvc"><input id="card-cvc" inputMode="numeric" autoComplete="cc-csc" maxLength={4} placeholder="3 digits" className={inputClass} /></Field>
                      <Field label="Name on card" htmlFor="card-name"><input id="card-name" autoComplete="cc-name" placeholder="As shown on the card" className={inputClass} /></Field>
                    </div>
                    <p className="m-0 mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden /> Card payments are processed by Stripe. DocFlow does not store your full card number.</p>
                  </>
                ) : (
                  <p className="m-0 mt-4 text-xs text-muted-foreground">We issue a proforma invoice with DocFlow’s bank details. Products activate after finance verifies the funds.</p>
                )}
              </Panel>

              <Panel title="Discounts and renewal">
                <div className="grid gap-4 sm:grid-cols-2">
                  <CodeField id="promo" label="Promotional code" icon={<Tag className="size-4 text-primary" aria-hidden />} placeholder="Enter a code" />
                  <CodeField id="partner" label="Partner referral" icon={<Percent className="size-4 text-primary" aria-hidden />} placeholder="Partner code, if referred" />
                </div>
                <InfoStrip icon={<RefreshCw />} className="mt-4 text-xs">Subscriptions renew at the end of each billing period, on the dates shown under Upcoming payments. Cancel any time from Subscriptions.</InfoStrip>
                <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed">
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                  <span>
                    I agree that my subscriptions renew as shown, and to the <a href="#" className={textLink}>DocFlow Terms and Conditions</a>, the <a href="#" className={textLink}>My DocFlow Account Terms</a>, the <a href="#" className={textLink}>Privacy Policy</a>
                    {cart.einvoicing ? " and the DocFlow e-Invoicing Customer Agreement." : "."}
                  </span>
                </label>
              </Panel>
            </>
          }
          aside={
            <OrderSummary org={org} totals={totals}>
              <button type="button" className={cn(btnPrimary, "h-12 w-full")} disabled={!agreed || paying} onClick={confirm}>
                {paying ? "Processing…" : totals.dueToday > 0 ? `Confirm payment · ${aed(totals.dueToday, true)}` : "Confirm order"}
              </button>
              <p className="m-0 mt-3 text-center text-xs text-muted-foreground">
                {agreed ? "You get a tax invoice once payment is confirmed." : "Tick the renewal and terms box to continue."}
              </p>
            </OrderSummary>
          }
        />
      )}
    </PurchaseFrame>
  );
}

/* ---------- Placed order pages ---------- */

/** Reads the last order once (localStorage), so the pages can render after it. */
function useOrder() {
  const [order, setOrder] = useState<PlacedOrder | null | undefined>(undefined);
  useEffect(() => setOrder(readOrder()), []);
  return order;
}

function NoOrder({ title }: { title: string }) {
  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: title }]} title={title}>
      <Panel title="No recent order">
        <p className="m-0 mb-4 text-sm text-muted-foreground">We could not find a recent order on this device.</p>
        <Link href="/products" className={btnPrimary}>Go to My Products</Link>
      </Panel>
    </PurchaseFrame>
  );
}

const STATUS_STEPS = [
  { title: "Order placed", detail: (o: PlacedOrder) => new Date(o.placedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(" at", ",") },
  { title: "Proforma invoice issued", detail: (o: PlacedOrder) => `${o.proforma} · sent to ${o.billTo.email || "your billing email"}` },
  { title: "Transfer and receipt", detail: () => "Waiting for your transfer receipt" },
  { title: "Pending payment verification", detail: () => "Finance verifies the funds have arrived" },
  { title: "Products activated", detail: () => "Automatic, after verification" },
];

/** Bank transfer: awaiting payment. */
export function BankTransferStatus() {
  const order = useOrder();
  const [submitted, setSubmitted] = useState(false);
  const [file, setFile] = useState<string | null>(null);
  if (order === undefined) return null;
  if (!order) return <NoOrder title="Bank transfer" />;

  const current = submitted ? 3 : 2;
  const products = orderProducts(order.lines);

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Review and pay" }, { label: "Bank transfer" }]} title="Bank transfer: awaiting payment" subtitle="Payment is not confirmed until the funds are verified. Card payments are confirmed automatically." aside={<Pill tone="warning">Awaiting payment</Pill>}>
      <Split
        main={
          <>
            <section className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary" aria-hidden><FileText className="size-5" /></span>
                <div>
                  <p className="m-0 flex items-center gap-2 font-medium">Proforma invoice issued <Pill tone="success">Sent by email</Pill></p>
                  <p className="m-0 text-xs text-muted-foreground">{order.proforma} · {aed(order.totals.dueToday, true)} · use the number as the payment reference</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/products/checkout/proforma" className={btnOutline}>View</Link>
                <Link href="/products/checkout/proforma?print=1" className={btnPrimary}><Download className="size-4" aria-hidden /> Download proforma invoice</Link>
              </div>
            </section>

            <Panel title="Status">
              <ol className="m-0 list-none space-y-4 p-0">
                {STATUS_STEPS.map((s, i) => {
                  const done = i < current;
                  const active = i === current;
                  return (
                    <li key={s.title} className="flex items-start gap-3">
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", done && "bg-accent text-primary", active && "bg-primary ring-4 ring-primary/20", !done && !active && "border border-input")} aria-hidden>
                        {done && <Check className="size-3.5" strokeWidth={2.5} />}
                      </span>
                      <div>
                        <p className={cn("m-0 text-sm font-medium", !done && !active && "text-muted-foreground")}>{s.title}</p>
                        <p className="m-0 text-xs text-muted-foreground">{s.detail(order)}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Panel>

            <Panel title="Upload the transfer receipt" subtitle="Helps us match your payment faster.">
              {submitted ? (
                <InfoStrip icon={<Check />} tone="success">Receipt submitted. Finance verifies the funds and your products activate automatically. We email you when it is done.</InfoStrip>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}>
                  <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-input bg-muted/50 px-4 py-8 text-center hover:bg-muted">
                    <Upload className="size-5 text-primary" aria-hidden />
                    <span className="text-sm font-medium">{file ?? "Drop your transfer receipt here, or choose a file"}</span>
                    <span className="text-xs text-muted-foreground">PDF, JPG or PNG, up to 10 MB</span>
                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? null)} />
                  </label>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Bank reference of your transfer" htmlFor="bt-ref"><input id="bt-ref" required placeholder="For example FT26344XXXXX" className={inputClass} /></Field>
                    <Field label="Amount transferred (AED)" htmlFor="bt-amount"><input id="bt-amount" required inputMode="decimal" defaultValue={num(order.totals.dueToday, true)} className={inputClass} /></Field>
                  </div>
                  <button type="submit" className={cn(btnPrimary, "mt-5")}>Submit for verification</button>
                </form>
              )}
            </Panel>
          </>
        }
        aside={
          <Panel title="Amount due" subtitle={`Order ${order.number} · VAT included`}>
            <p className="m-0 text-2xl font-medium">{aed(order.totals.dueToday, true)}</p>
            <BankDetails reference={order.proforma} className="mt-4" />
            <p className="m-0 mt-5 border-b border-border pb-2 text-xs font-medium">Products in this order</p>
            <ul className="m-0 list-none divide-y divide-border p-0">
              {products.map(({ product }) => (
                <li key={product.id} className="flex items-center gap-3 py-2.5">
                  <ProductMark letter={product.letter} size="sm" />
                  <span className="flex-1 text-sm font-medium">{product.name}</span>
                  {product.id === "workspace" ? <Pill tone="violet">Pre-order saved</Pill> : <Pill tone="warning">Awaiting payment</Pill>}
                </li>
              ))}
            </ul>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

function BankDetails({ reference, className, align = "left" }: { reference: string; className?: string; align?: "left" | "right" }) {
  const rows: [string, string][] = [["Reference", reference], ["IBAN", DOCFLOW_COMPANY.iban], ["SWIFT", DOCFLOW_COMPANY.swift], ["Bank", DOCFLOW_COMPANY.bank]];
  return (
    <dl className={cn("m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm", className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className={cn("m-0 font-medium", align === "right" && "text-right")}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Proforma invoice, generated from the order (the Workspace pre-order is not on it). */
export function ProformaInvoice() {
  const order = useOrder();
  const [emailed, setEmailed] = useState(false);
  useEffect(() => {
    if (order && new URLSearchParams(window.location.search).get("print") === "1") window.setTimeout(() => window.print(), 300);
  }, [order]);
  if (order === undefined) return null;
  if (!order) return <NoOrder title="Proforma invoice" />;

  const items = invoiceItems(order.lines);
  const issued = new Date(order.placedAt);
  const fmt = (n: number) => num(n, true);
  const b = order.billTo;

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Bank transfer", href: "/products/checkout/bank-transfer" }, { label: "Proforma invoice" }]} title={`Proforma invoice ${order.proforma}`} subtitle="Generated for your order. The Workspace pre-order is not on it: nothing is due for it today." aside={<Pill tone="warning">Awaiting payment</Pill>}>
      <Split
        main={
          <article className="rounded-2xl border border-border bg-white p-6 shadow-card sm:p-10">
            <h2 className="m-0 text-center text-2xl font-medium">Proforma Invoice</h2>
            <div className="mt-6 flex flex-wrap justify-between gap-6">
              <div className="text-xs">
                <DocFlowLogo />
                <p className="m-0 mt-4 text-base font-medium">{DOCFLOW_COMPANY.name}</p>
                <p className="m-0 text-muted-foreground">{DOCFLOW_COMPANY.address}</p>
                <p className="m-0 text-muted-foreground">TRN: {DOCFLOW_COMPANY.trn}</p>
                <p className="m-0 mt-3 font-medium">Account name: {DOCFLOW_COMPANY.name}</p>
                <p className="m-0 text-muted-foreground">Bank: {DOCFLOW_COMPANY.bank}</p>
                <p className="m-0 text-muted-foreground">IBAN: {DOCFLOW_COMPANY.iban}</p>
                <p className="m-0 text-muted-foreground">SWIFT: {DOCFLOW_COMPANY.swift}</p>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <p className="m-0 text-lg font-medium text-foreground">{order.proforma}</p>
                <p className="m-0">Reference: {order.number}</p>
                <p className="m-0">Invoice date: {issued.toISOString().slice(0, 10)}</p>
              </div>
            </div>
            <div className="mt-6 border-t border-border pt-4 text-xs">
              <p className="m-0 font-medium">BILL TO</p>
              <p className="m-0 text-muted-foreground">{b.name}</p>
              {(b.address || b.emirate) && <p className="m-0 text-muted-foreground">{[b.address, b.emirate, "UAE"].filter(Boolean).join(", ")}</p>}
              {b.trn && <p className="m-0 text-muted-foreground">TRN: {b.trn}</p>}
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-xs">
                <thead>
                  <tr className="bg-muted text-muted-foreground">
                    {["#", "Item & Description", "QTY", "UoM", "Gross Price", "Discount %", "Subtotal", "VAT %", "VAT Amount", "Line Amount"].map((h, i) => (
                      <th key={h} className={cn("px-2 py-2 font-medium", i === 1 ? "text-left" : "text-right", i === 0 && "text-left")}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => {
                    const sub = it.unit * it.qty;
                    const vat = Math.round(sub * VAT_RATE * 100) / 100;
                    return (
                      <tr key={i} className="border-b border-border">
                        <td className="px-2 py-3">{i + 1}</td>
                        <td className="px-2 py-3">{it.description}</td>
                        <td className="px-2 py-3 text-right">{it.qty}</td>
                        <td className="px-2 py-3 text-right">{it.uom}</td>
                        <td className="px-2 py-3 text-right">{fmt(it.unit)}</td>
                        <td className="px-2 py-3 text-right">0</td>
                        <td className="px-2 py-3 text-right">{fmt(sub)}</td>
                        <td className="px-2 py-3 text-right">{VAT_RATE * 100}</td>
                        <td className="px-2 py-3 text-right">{fmt(vat)}</td>
                        <td className="px-2 py-3 text-right">{fmt(sub + vat)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <dl className="m-0 mt-6 space-y-2 text-sm">
              {[["Gross Value", order.totals.subtotal], ["Subscription Fee Discount", 0], ["Net Value", order.totals.subtotal], ["Total VAT Amount", order.totals.vat]].map(([k, v]) => (
                <div key={k} className="flex justify-between"><dt className="text-muted-foreground">{k}</dt><dd className="m-0">{aed(v as number, true)}</dd></div>
              ))}
              <div className="flex justify-between border-t border-border pt-3 text-base font-medium"><dt>Total Amount</dt><dd className="m-0">{aed(order.totals.dueToday, true)}</dd></div>
            </dl>
            <p className="m-0 mt-8 text-center text-[11px] text-muted-foreground">This is a computer-generated proforma invoice; no signature is required.</p>
          </article>
        }
        aside={
          <Panel title="Pay by bank transfer" subtitle={`Order ${order.number}`}>
            <p className="m-0 text-2xl font-medium">{aed(order.totals.dueToday, true)}</p>
            <p className="m-0 mt-1 text-xs text-muted-foreground">VAT included · valid until {dateLabel(new Date(issued.getTime() + 7 * 864e5))}</p>
            <dl className="m-0 mt-4 divide-y divide-border border-t border-border text-sm">
              {[["Account name", DOCFLOW_COMPANY.name], ["Bank", DOCFLOW_COMPANY.bank], ["IBAN", DOCFLOW_COMPANY.iban], ["SWIFT", DOCFLOW_COMPANY.swift], ["Reference", order.proforma]].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="m-0 text-right font-medium">{v}</dd></div>
              ))}
            </dl>
            <InfoStrip icon={<AlertTriangle />} tone="warning" className="mt-4 text-xs">Write <strong className="font-medium">{order.proforma}</strong> as the payment reference.</InfoStrip>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className={btnOutline} onClick={() => window.print()}><Download className="size-4" aria-hidden /> Download PDF</button>
              <button type="button" className={btnOutline} onClick={() => setEmailed(true)}>{emailed ? "Sent" : "Email it"}</button>
            </div>
            <Link href="/products/checkout/bank-transfer" className={cn(btnPrimary, "mt-3 h-11 w-full")}>Back to payment status</Link>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/** Payment received (card): payment status, then each product's own status and next action. */
export function PaymentReceived() {
  const order = useOrder();
  if (order === undefined) return null;
  if (!order) return <NoOrder title="Payment received" />;

  const products = orderProducts(order.lines);
  const status = (id: string): [ReactNode, ReactNode] => {
    switch (id) {
      case "einvoicing":
        return [<Pill key="s" tone="warning">Onboarding required</Pill>, <Link key="a" href="/products/e-invoicing/onboarding" className={cn(btnPrimary, "h-9 px-4")}>Complete onboarding <ArrowRight className="size-4" aria-hidden /></Link>];
      case "workspace":
        return [<Pill key="s" tone="violet">Pre-ordered</Pill>, <Link key="a" href="/subscriptions" className={cn(btnOutline, "h-9 px-4")}>View pre-order</Link>];
      default:
        return [<Pill key="s" tone="success">Active</Pill>, <Link key="a" href="/subscriptions" className={cn(btnPrimary, "h-9 px-4")}>Open product <ArrowRight className="size-4" aria-hidden /></Link>];
    }
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "Payment received" }]} title="Payment received" subtitle="Order confirmed. Product status is shown separately from payment status." steps={STEPS} current={3}>
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-white p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-success-soft text-success" aria-hidden><Check className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground">Payment status <Pill tone="success">Paid</Pill></p>
          <p className="m-0 mt-1">
            Order {order.number} · <strong className="font-medium">{aed(order.totals.dueToday, true)}</strong> paid by card on {dateLabel(new Date(order.placedAt))} · tax invoice {order.invoice}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/invoices" className={btnOutline}><Download className="size-4" aria-hidden /> Download invoice</Link>
          <Link href="/" className={btnPrimary}>Go to My DocFlow</Link>
        </div>
      </section>

      <Panel title="Product activation">
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[620px] border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-normal">Product</th>
                <th className="px-4 py-3 font-normal">Product status</th>
                <th className="px-4 py-3 font-normal">Next action</th>
              </tr>
            </thead>
            <tbody>
              {products.map(({ product, summary, lines }) => {
                const [pill, action] = status(product.id);
                const detail = product.id === "workspace" ? "Pre-order, expected January 2027" : product.id === "einvoicing" ? `${lines[0]?.name}, yearly` : summary;
                return (
                  <tr key={product.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductMark letter={product.letter} size="sm" />
                        <div>
                          <p className="m-0 font-medium">{product.name}</p>
                          <p className="m-0 text-xs text-muted-foreground">{detail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{pill}</td>
                    <td className="px-4 py-3">{action}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="m-0 mt-4 text-xs text-muted-foreground">Paid products that are available now are activated automatically. E-invoicing becomes operational after onboarding. Pre-orders stay Pre-ordered until launch.</p>
      </Panel>
    </PurchaseFrame>
  );
}
