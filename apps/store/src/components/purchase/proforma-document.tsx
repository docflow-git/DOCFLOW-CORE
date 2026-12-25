import type { Proforma, ProformaRow } from "@/lib/billing-api";
import { aed, formatDecimal } from "@/lib/format";

/** "Company name" / company_name / companyName -> "companyname", to recognise the issuer lines among the bank lines. */
const norm = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "");
const NAME = ["company", "companyname", "legalname", "issuer", "seller", "businessname"];
const ADDRESS = ["address", "companyaddress", "registeredaddress"];
const TRN = ["trn", "vatnumber", "taxnumber", "taxregistrationnumber", "vattrn"];

const label = (k: string) => {
  const s = k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase();
  return ["iban", "swift", "bic", "trn"].includes(s) ? s.toUpperCase() : s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * The issuer (top left of the proforma) comes from the same lines finance enters under "Bank account shown on proformas":
 * lines labelled Company, Address and TRN form the issuer block; every other line is a bank line. With no Company line,
 * the account name is used, as on the bank account itself.
 */
export function splitIssuer(details: Record<string, string> | null | undefined) {
  const entries = Object.entries(details ?? {}).filter(([, v]) => typeof v === "string" && v.trim()) as [string, string][];
  const find = (keys: string[]) => entries.find(([k]) => keys.includes(norm(k)))?.[1].trim() ?? null;
  const issuerKeys = [...NAME, ...ADDRESS, ...TRN];
  const name = find(NAME) ?? find(["accountname", "accountholder", "beneficiary", "beneficiaryname"]) ?? "DocFlow";
  return { name, address: find(ADDRESS), trn: find(TRN), bank: entries.filter(([k]) => !issuerKeys.includes(norm(k))).map(([k, v]) => [label(k), v.trim()] as [string, string]) };
}

/** The DocFlow mark used on documents. */
export function DocFlowMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1062 1047" className={className} role="img" aria-label="DocFlow">
      <defs>
        <linearGradient id="df-doc-mark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5fe1e6" />
          <stop offset="0.55" stopColor="#2c8fca" />
          <stop offset="1" stopColor="#0a4fb3" />
        </linearGradient>
      </defs>
      <path d="M580 0H1062V1047H580A580 523.5 0 0 1 580 0Z" fill="url(#df-doc-mark)" />
      <path d="M597 20L1062 463V562L597 1025Z" fill="#fff" />
    </svg>
  );
}

const num = (v: string) => formatDecimal(v);
const TH = "px-1.5 py-3 text-center font-medium";
const TD = "px-1.5 py-3 text-center";

/** The proforma invoice, laid out like DocFlow's tax invoices. Prints on its own (A4) when the customer downloads it. */
export function ProformaDocument({ p, asInvoice = false }: { p: Proforma; asInvoice?: boolean }) {
  const inv = asInvoice ? p.invoice ?? null : null;
  const issuer = splitIssuer(p.bankDetails);
  const rows: ProformaRow[] = p.rows ?? [];
  const t = p.totals;
  const date = (p.issuedAt ?? "").slice(0, 10);
  return (
    <article id="proforma-doc" className="rounded-2xl border border-border bg-white p-6 text-[#2b2b38] shadow-card sm:p-10">
      <style>{`@media print {
        @page { size: A4; margin: 14mm; }
        body * { visibility: hidden !important; }
        #proforma-doc, #proforma-doc * { visibility: visible !important; }
        #proforma-doc { position: absolute; inset: 0 0 auto 0; border: 0 !important; box-shadow: none !important; padding: 0 !important; border-radius: 0 !important; }
        #proforma-doc * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }`}</style>

      <h2 className="m-0 text-center text-[26px] font-semibold text-[#1d1d2b]">{inv ? "Tax Invoice" : "Proforma Invoice"}</h2>
      {inv && <p className="m-0 mt-1 text-center"><span className="inline-block rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700">PAID BY BANK TRANSFER</span></p>}

      <div className="mt-2 flex flex-wrap justify-between gap-6">
        <div className="max-w-[340px] text-[13px] leading-snug">
          <DocFlowMark className="h-[68px] w-[68px]" />
          <p className="m-0 mt-2 text-xl font-semibold text-[#1d1d2b]">{issuer.name}</p>
          {issuer.address && <p className="m-0 mt-1 whitespace-pre-line text-muted-foreground">{issuer.address}</p>}
          {issuer.trn && <p className="m-0 mt-1 text-muted-foreground">TRN: {issuer.trn}</p>}
          {issuer.bank.length > 0 && (
            <div className="mt-4 space-y-1 text-muted-foreground">
              {issuer.bank.map(([k, v], i) => <p key={k} className={i === 0 ? "m-0 font-semibold" : "m-0"}>{k}: {v}</p>)}
            </div>
          )}
        </div>
        <div className="text-[13px] leading-snug text-muted-foreground sm:text-right">
          <p className="m-0 text-xl font-semibold text-[#1d1d2b]">{inv ? inv.number : p.number}</p>
          {inv && <p className="m-0 mt-1">Proforma: {p.number}</p>}
          <p className="m-0 mt-1">Reference: {p.reference}</p>
          {inv ? <p className="m-0">Invoice date: {String(inv.paidAt).slice(0, 10)}</p> : date && <p className="m-0">Invoice date: {date}</p>}
          {!inv && <p className="m-0">Valid until: {String(p.validUntil).slice(0, 10)}</p>}
        </div>
      </div>

      <hr className="my-6 border-0 border-t border-border" />

      {p.billTo && (
        <div className="text-[13px] leading-relaxed">
          <p className="m-0 text-xs font-bold uppercase tracking-wide text-[#1d1d2b]">Bill to</p>
          <p className="m-0 mt-1">{p.billTo.name}</p>
          {p.billTo.addressLines.map((l) => <p key={l} className="m-0">{l}</p>)}
          {p.billTo.trn && <p className="m-0">TRN: {p.billTo.trn}</p>}
        </div>
      )}

      <div className="mt-6 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[640px] border-collapse text-[11px] print:min-w-0 print:text-[10px]">
          <thead>
            <tr className="bg-[#efedf3] text-[#55556a]">
              <th className={TH}>#</th>
              <th className="px-2 py-3 text-left font-medium">Item &amp; Description</th>
              <th className={TH}>QTY</th><th className={TH}>UoM</th><th className={TH}>Gross Price</th><th className={TH}>Discount %</th>
              <th className={TH}>Subtotal</th><th className={TH}>VAT %</th><th className={TH}>VAT Amount</th><th className={TH}>Line Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-border">
                <td className={TD}>{i + 1}</td>
                <td className="px-2 py-3 text-left">{r.description}{r.detail && <span className="block text-[10px] text-muted-foreground">{r.detail}</span>}</td>
                <td className={TD}>{r.quantity}</td><td className={TD}>{r.uom}</td><td className={TD}>{num(r.unitPrice)}</td>
                <td className={TD}>{r.discountPercent}</td><td className={TD}>{num(r.subtotal)}</td><td className={TD}>{r.vatPercent}</td>
                <td className={TD}>{num(r.vat)}</td><td className={TD}>{num(r.total)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={10} className="px-2 py-4 text-center text-muted-foreground">No lines.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-6 space-y-2.5 text-[13px]">
        <Line label="Gross Value" value={aed(t?.gross ?? p.net, true)} />
        <Line label="Subscription Fee Discount" value={aed(t?.discount ?? "0", true)} />
        <Line label="Net Value" value={aed(t?.net ?? p.net, true)} />
        <Line label="Total VAT Amount" value={aed(t?.vat ?? p.vat, true)} />
        {t && Number(t.walletApplied) > 0 && <Line label="Paid from wallet" value={`− ${aed(t.walletApplied, true)}`} />}
        <div className="flex justify-between border-t border-border pt-3 text-base font-semibold text-[#1d1d2b]">
          <span>{t && Number(t.walletApplied) > 0 ? "Amount Due" : "Total Amount"}</span><span>{aed(p.amountDue, true)}</span>
        </div>
      </div>

      <p className="m-0 mt-10 text-center text-[11px] text-muted-foreground print:mt-6">This is a computer-generated proforma invoice; no signature is required.</p>
    </article>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-muted-foreground"><span>{label}</span><span>{value}</span></div>;
}
