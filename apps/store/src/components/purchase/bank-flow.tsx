"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Download, FileText, Upload } from "lucide-react";
import { cn } from "@docflow/ui";
import { getProforma, normaliseAmount, RECEIPT_MAX_BYTES, RECEIPT_TYPES, uploadReceipt, validateReceipt, type Proforma } from "@/lib/billing-api";
import { aed, dateLabel, dateTimeLabel } from "@/lib/format";
import { quoteErrorMessage } from "@/lib/use-quote";
import { DocFlowLogo } from "../docflow-logo";
import { ErrorBlock, LoadingBlock, MY_PRODUCTS, Row } from "./checkout-parts";
import { btnOutline, btnPrimary, inputClass, InfoStrip, Panel, Pill, PurchaseFrame, Split, type PillTone } from "./ui";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Core's status -> what the customer reads. */
export function proformaStatus(status: string): { label: string; tone: PillTone; canUpload: boolean; text: string } {
  switch (status) {
    case "open": return { label: "Awaiting payment", tone: "warning", canUpload: true, text: "Transfer the amount, then upload your receipt so finance can match it." };
    case "receipt_submitted": return { label: "Receipt under review", tone: "info", canUpload: true, text: "Finance is verifying the funds. Your products activate automatically once it is approved. You can replace the receipt if you uploaded the wrong file." };
    case "rejected": return { label: "Receipt rejected", tone: "danger", canUpload: true, text: "Finance could not match your receipt. Upload a corrected receipt below." };
    case "approved": case "paid": return { label: "Payment confirmed", tone: "success", canUpload: false, text: "Payment confirmed. Your products are active." };
    case "expired": return { label: "Expired", tone: "muted", canUpload: false, text: "This proforma has expired. Start a new order from your cart." };
    case "void": return { label: "Cancelled", tone: "muted", canUpload: false, text: "This proforma was cancelled." };
    default: return { label: status.replace(/_/g, " "), tone: "muted", canUpload: false, text: "" };
  }
}

/** "accountName" / "swift_code" -> "Account name" / "Swift code". Bank details are whatever Core stores; keys are not assumed. */
export const humaniseKey = (k: string) => {
  const s = k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase();
  if (s === "iban" || s === "swift" || s === "bic" || s === "trn") return s.toUpperCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function BankDetails({ details, reference }: { details: Record<string, string>; reference: string }) {
  const rows = Object.entries(details ?? {}).filter(([, v]) => typeof v === "string" && v.trim());
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt className="text-muted-foreground">Payment reference</dt>
      <dd className="m-0 font-mono font-medium">{reference}</dd>
      {rows.map(([k, v]) => (
        <div key={k} className="contents"><dt className="text-muted-foreground">{humaniseKey(k)}</dt><dd className="m-0 break-all font-medium">{v}</dd></div>
      ))}
    </dl>
  );
}

function useProforma() {
  const params = useSearchParams();
  const id = params.get("proforma") ?? params.get("id") ?? "";
  const [state, setState] = useState<{ status: "loading" } | { status: "ready"; p: Proforma } | { status: "error"; message: string } | { status: "none" }>({ status: "loading" });
  const load = useCallback(() => {
    if (!UUID.test(id)) { setState({ status: "none" }); return () => undefined; }
    let alive = true;
    setState({ status: "loading" });
    getProforma(id).then((p) => alive && setState({ status: "ready", p })).catch((e) => alive && setState({ status: "error", message: quoteErrorMessage(e) }));
    return () => { alive = false; };
  }, [id]);
  useEffect(() => load(), [load]);
  return { state, reload: load, id };
}

function NoProforma({ title }: { title: string }) {
  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: title }]} title={title}>
      <Panel title="No bank transfer in progress">
        <p className="m-0 mb-4 text-sm text-muted-foreground">Open a proforma from your order, or start a new order from your cart.</p>
        <Link href="/products/cart" className={btnPrimary}>Go to cart</Link>
      </Panel>
    </PurchaseFrame>
  );
}

/* ---------- Receipt upload ---------- */

export function ReceiptForm({ proforma, onUploaded }: { proforma: Proforma; onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [amount, setAmount] = useState(proforma.amountDue);
  const [ref, setRef] = useState(proforma.reference);
  const [payer, setPayer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const pick = (f: File | null) => {
    setError(f ? validateReceipt(f) : null);
    setFile(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return setError("Attach your transfer receipt (PDF, PNG or JPG).");
    const fileError = validateReceipt(file);
    if (fileError) return setError(fileError);
    const claimed = normaliseAmount(amount);
    if (!claimed) return setError("Enter the amount you transferred, for example 1250.00.");
    setBusy(true); setError(null);
    try {
      await uploadReceipt(proforma.id, file, { claimedAmount: claimed, claimedReference: ref, payerName: payer });
      setDone(true);
      onUploaded();
    } catch (err) {
      setError(quoteErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done) return <InfoStrip icon={<Check />} tone="success">Receipt submitted. Finance verifies the funds and your products activate automatically. We email you when it is done.</InfoStrip>;

  return (
    <form onSubmit={submit} noValidate>
      <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-input bg-muted/50 px-4 py-8 text-center hover:bg-muted">
        <Upload className="size-5 text-primary" aria-hidden />
        <span className="text-sm font-medium">{file?.name ?? "Choose your transfer receipt"}</span>
        <span className="text-xs text-muted-foreground">PDF, JPG or PNG, up to {Math.floor(RECEIPT_MAX_BYTES / 1048576)} MB</span>
        <input type="file" aria-label="Transfer receipt" accept={[...RECEIPT_TYPES, ".pdf", ".png", ".jpg", ".jpeg"].join(",")} className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bt-amount" className="mb-1.5 block text-sm font-medium">Amount transferred (AED)</label>
          <input id="bt-amount" required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="bt-ref" className="mb-1.5 block text-sm font-medium">Reference used on the transfer</label>
          <input id="bt-ref" value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="bt-payer" className="mb-1.5 block text-sm font-medium">Name of the account holder who paid (optional)</label>
          <input id="bt-payer" value={payer} maxLength={120} onChange={(e) => setPayer(e.target.value)} className={inputClass} />
        </div>
      </div>
      {error && <p role="alert" className="m-0 mt-3 rounded-xl border border-destructive-border bg-destructive-soft px-3 py-2 text-xs text-destructive">{error}</p>}
      <button type="submit" disabled={busy} className={cn(btnPrimary, "mt-5")}>{busy ? "Uploading…" : "Submit for verification"}</button>
    </form>
  );
}

/* ---------- Bank transfer: awaiting payment ---------- */

function BankTransferInner() {
  const { state, reload, id } = useProforma();
  if (state.status === "none") return <NoProforma title="Bank transfer" />;
  const crumbs = [MY_PRODUCTS, { label: "Review and pay", href: "/products/checkout" }, { label: "Bank transfer" }];
  if (state.status === "loading") return <PurchaseFrame crumbs={crumbs} title="Bank transfer"><LoadingBlock>Loading your proforma…</LoadingBlock></PurchaseFrame>;
  if (state.status === "error") return <PurchaseFrame crumbs={crumbs} title="Bank transfer"><ErrorBlock title="We could not load your proforma." message={state.message} onRetry={reload} /></PurchaseFrame>;
  const p = state.p;
  const s = proformaStatus(p.status);
  return (
    <PurchaseFrame crumbs={crumbs} title="Bank transfer" subtitle="Payment is not confirmed until the funds are verified. Card payments are confirmed automatically." aside={<Pill tone={s.tone}>{s.label}</Pill>}>
      <Split
        main={
          <>
            <section className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary" aria-hidden><FileText className="size-5" /></span>
                <div>
                  <p className="m-0 font-medium">Proforma invoice {p.number}</p>
                  <p className="m-0 text-xs text-muted-foreground">{aed(p.amountDue, true)} · valid until {dateLabel(p.validUntil)} · write {p.reference} as the payment reference</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/products/checkout/proforma?proforma=${id}`} className={btnOutline}>View</Link>
                <Link href={`/products/checkout/proforma?proforma=${id}&print=1`} className={btnPrimary}><Download className="size-4" aria-hidden /> Download proforma invoice</Link>
              </div>
            </section>

            {p.rejection && <InfoStrip icon={<AlertTriangle />} tone="warning"><strong className="font-medium">Receipt rejected.</strong> {p.rejection.comment}</InfoStrip>}
            {s.text && <p className="m-0 text-sm text-muted-foreground">{s.text}</p>}

            {p.receipt && (
              <Panel title="Your receipt">
                <p className="m-0 text-sm">{p.receipt.originalName} · claimed {aed(p.receipt.claimedAmount, true)} · uploaded {dateTimeLabel(p.receipt.uploadedAt)}</p>
              </Panel>
            )}

            {s.canUpload && (
              <Panel title={p.receipt ? "Upload a different receipt" : "Upload the transfer receipt"} subtitle="Helps us match your payment faster.">
                <ReceiptForm proforma={p} onUploaded={reload} />
              </Panel>
            )}
          </>
        }
        aside={
          <Panel title="Amount due" subtitle={`VAT included · ${p.number}`}>
            <p className="m-0 text-2xl font-medium">{aed(p.amountDue, true)}</p>
            <div className="mt-4"><BankDetails details={p.bankDetails} reference={p.reference} /></div>
            <InfoStrip icon={<AlertTriangle />} tone="warning" className="mt-4 text-xs">Write <strong className="font-medium">{p.reference}</strong> as the payment reference, or we cannot match your transfer.</InfoStrip>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

export const BankTransferStatus = () => <Suspense fallback={null}><BankTransferInner /></Suspense>;

/* ---------- Proforma invoice ---------- */

function ProformaInner() {
  const { state, reload, id } = useProforma();
  const params = useSearchParams();
  const print = params.get("print") === "1";
  useEffect(() => {
    if (state.status === "ready" && print) { const t = window.setTimeout(() => window.print(), 300); return () => window.clearTimeout(t); }
  }, [state.status, print]);

  if (state.status === "none") return <NoProforma title="Proforma invoice" />;
  const crumbs = [MY_PRODUCTS, { label: "Bank transfer", href: `/products/checkout/bank-transfer?proforma=${id}` }, { label: "Proforma invoice" }];
  if (state.status === "loading") return <PurchaseFrame crumbs={crumbs} title="Proforma invoice"><LoadingBlock>Loading your proforma…</LoadingBlock></PurchaseFrame>;
  if (state.status === "error") return <PurchaseFrame crumbs={crumbs} title="Proforma invoice"><ErrorBlock title="We could not load your proforma." message={state.message} onRetry={reload} /></PurchaseFrame>;
  const p = state.p;
  const s = proformaStatus(p.status);
  return (
    <PurchaseFrame crumbs={crumbs} title={`Proforma invoice ${p.number}`} subtitle="Issued by DocFlow for your order." aside={<Pill tone={s.tone}>{s.label}</Pill>}>
      <Split
        main={
          <article className="rounded-2xl border border-border bg-white p-6 shadow-card sm:p-10">
            <h2 className="m-0 text-center text-2xl font-medium">Proforma Invoice</h2>
            <div className="mt-6 flex flex-wrap justify-between gap-6">
              <div className="text-xs"><DocFlowLogo /></div>
              <div className="text-right text-xs text-muted-foreground">
                <p className="m-0 text-lg font-medium text-foreground">{p.number}</p>
                <p className="m-0">Payment reference: {p.reference}</p>
                <p className="m-0">Valid until: {dateLabel(p.validUntil)}</p>
              </div>
            </div>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-xs">
                <thead>
                  <tr className="bg-muted text-muted-foreground">
                    {["Description", "Net", "VAT", "Total"].map((h, i) => <th key={h} className={cn("px-2 py-2 font-medium", i === 0 ? "text-left" : "text-right")}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {p.lines.map((l, i) => (
                    <tr key={i} className="border-b border-border">
                      <td className="px-2 py-3">{l.description}</td>
                      <td className="px-2 py-3 text-right">{aed(l.net, true)}</td>
                      <td className="px-2 py-3 text-right">{aed(l.vat, true)}</td>
                      <td className="px-2 py-3 text-right">{aed(l.total, true)}</td>
                    </tr>
                  ))}
                  {p.lines.length === 0 && <tr><td colSpan={4} className="px-2 py-4 text-center text-muted-foreground">No lines.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="mt-6 space-y-2">
              <Row label="Net value" value={aed(p.net, true)} />
              <Row label="Total VAT" value={aed(p.vat, true)} />
              <div className="flex justify-between border-t border-border pt-3 text-base font-medium"><span>Total amount</span><span>{aed(p.amountDue, true)}</span></div>
            </div>
            <section className="mt-8 border-t border-border pt-6" aria-label="Bank account">
              <p className="m-0 text-sm font-medium">Bank account</p>
              <p className="m-0 mt-1 text-xs text-muted-foreground">Transfer the total amount to this account and write the payment reference on the transfer.</p>
              <div className="mt-3"><BankDetails details={p.bankDetails} reference={p.reference} /></div>
            </section>
            <p className="m-0 mt-8 text-center text-[11px] text-muted-foreground">This is a computer-generated proforma invoice; no signature is required.</p>
          </article>
        }
        aside={
          <Panel title="Pay by bank transfer" subtitle={p.number}>
            <p className="m-0 text-2xl font-medium">{aed(p.amountDue, true)}</p>
            <p className="m-0 mt-1 text-xs text-muted-foreground">VAT included · valid until {dateLabel(p.validUntil)}</p>
            <div className="mt-4 border-t border-border pt-4"><BankDetails details={p.bankDetails} reference={p.reference} /></div>
            <InfoStrip icon={<AlertTriangle />} tone="warning" className="mt-4 text-xs">Write <strong className="font-medium">{p.reference}</strong> as the payment reference.</InfoStrip>
            <button type="button" className={cn(btnOutline, "mt-4 w-full print:hidden")} onClick={() => window.print()}><Download className="size-4" aria-hidden /> Download PDF</button>
            <Link href={`/products/checkout/bank-transfer?proforma=${id}`} className={cn(btnPrimary, "mt-3 h-11 w-full print:hidden")}>Back to payment status</Link>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

export const ProformaInvoice = () => <Suspense fallback={null}><ProformaInner /></Suspense>;
