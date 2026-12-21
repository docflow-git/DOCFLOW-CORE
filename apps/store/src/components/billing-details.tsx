"use client";

import Link from "next/link";
import { AlarmClock, ChevronRight } from "lucide-react";
import { DashboardPage } from "./dashboard-page";
import { DataState, NotAvailable } from "./data-state";
import { SubscriptionsList } from "./dashboard-lists";
import { BILLING_SECTIONS, type BillingSectionId } from "@/lib/billing-sections";
import { nextRenewal, useSubscriptions, useWallet } from "@/lib/billing-data";
import { aed, dateLabel, dateTimeLabel } from "@/lib/format";

/* Billing pages of the dashboard. Everything shown is read from Core for the selected organisation. Where Core has no endpoint yet
   (saved card, notification recipients, billing address) the page says so: no sample values. */

const TERMS_URL = "https://www.docflow.ae/terms-conditions";

/** Wallet credit: balance, what is held by open orders, and what can be spent now, with the ledger. */
function CreditsInfo() {
  const state = useWallet();
  return (
    <DataState state={state} label="your wallet" empty="">
      {(w) => (
        <>
          <div className="grid gap-6 lg:grid-cols-[1.75fr_1fr]">
            <section aria-label="Credits available" className="overflow-hidden rounded-2xl border border-border">
              <div className="px-6 py-6 text-center">
                <h3 className="text-[15px] font-semibold text-muted-foreground">Credit available to spend</h3>
                <p className="mt-2 text-3xl font-medium tracking-tight">{aed(w.available, true)}</p>
              </div>
              <dl className="grid grid-cols-2 border-t border-border">
                {[["Balance", w.balance], ["Held by open orders", w.reserved]].map(([label, amount], i) => (
                  <div key={label} className={i ? "border-l border-border px-4 py-6 text-center" : "px-4 py-6 text-center"}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="m-0 mt-2 text-2xl font-medium tracking-tight">{aed(amount, true)}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section aria-label="Credit expiry" className="grid grid-cols-[96px_1fr] overflow-hidden rounded-2xl border border-border">
              <div className="grid place-items-center bg-accent/60"><AlarmClock className="size-10 text-primary" strokeWidth={1.5} aria-hidden /></div>
              <div className="px-6 py-6 text-center">
                <h3 className="text-[15px] font-semibold">Applied at checkout</h3>
                <p className="mt-3 text-sm text-muted-foreground">Credit is applied after VAT, as a payment method, when you pay.</p>
              </div>
            </section>
          </div>

          <h3 className="mb-3 mt-8 text-[15px] font-semibold">Recent wallet activity</h3>
          {w.entries.length === 0 ? (
            <NotAvailable>No wallet activity yet.</NotAvailable>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <thead className="bg-muted text-left text-muted-foreground"><tr>{["Date", "Type", "Amount", "Reason"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {w.entries.map((e) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className="px-4 py-3">{dateTimeLabel(e.createdAt)}</td>
                      <td className="px-4 py-3">{e.type.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3 font-medium">{aed(e.amount, true)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{e.reason ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-6 text-right">
            <a href={TERMS_URL} className="inline-flex items-center gap-0.5 rounded text-sm font-medium text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring">
              Terms &amp; Conditions <ChevronRight className="size-4" aria-hidden />
            </a>
          </p>
        </>
      )}
    </DataState>
  );
}

/** Payment method: Core has no endpoint for the saved card yet, so none is shown. Upcoming renewals are real. */
function PaymentMethods() {
  const subs = useSubscriptions();
  return (
    <>
      <NotAvailable>
        Your saved card is not shown here yet. Cards are collected and stored by Stripe only; DocFlow never sees the card number.
        To pay by a different card, use a new payment from Review and pay, or choose bank transfer.
      </NotAvailable>
      <div className="mt-6">
        <DataState state={subs} label="your renewals" empty="">
          {(rows) => {
            const next = nextRenewal(rows);
            return (
              <p className="m-0 rounded-2xl border border-border bg-muted px-4 py-4 text-sm">
                {next ? <>Next renewal: <strong className="font-medium">{next.productName}</strong>, {aed(next.priceAmount, true)} + VAT on {dateLabel(next.currentPeriodEnd)}.</> : "No upcoming renewal."}
              </p>
            );
          }}
        </DataState>
      </div>
    </>
  );
}

/** Wallet balance card used on the rewards page. */
function SubscriptionBalance() {
  const state = useWallet();
  return (
    <DataState state={state} label="your balance" empty="">
      {(w) => (
        <section aria-label="Subscription balance" className="overflow-hidden rounded-2xl border border-border">
          <div className="px-6 py-8 text-center">
            <h3 className="text-[15px] font-semibold text-muted-foreground">DocFlow wallet balance</h3>
            <p className="mt-2 text-3xl font-medium tracking-tight">{aed(w.balance, true)}</p>
            <p className="mt-2 text-sm text-muted-foreground">Available credit is used first when you pay.</p>
          </div>
        </section>
      )}
    </DataState>
  );
}

/** One billing page inside the dashboard layout. */
export function BillingSection({ section }: { section: BillingSectionId }) {
  return (
    <DashboardPage title={BILLING_SECTIONS[section]}>
      {section === "subscriptions" ? (
        <>
          <SubscriptionsList />
          <h2 className="mb-4 mt-10 text-lg font-medium">Payment Method</h2>
          <PaymentMethods />
        </>
      ) : section === "invoices" ? (
        <NotAvailable>
          Your invoices are listed in <Link href="/transaction-history" className="font-medium text-primary underline">Transaction History</Link>, with a PDF for each.
          Merging or splitting invoices is not available yet.
        </NotAvailable>
      ) : section === "rewards" ? (
        <>
          <CreditsInfo />
          <div className="mt-6"><SubscriptionBalance /></div>
        </>
      ) : section === "notifications" ? (
        <NotAvailable>Notification recipients cannot be edited here yet. Billing emails go to the organisation owner.</NotAvailable>
      ) : (
        <>
          <h2 className="mb-4 text-lg font-medium">Billing Address & Other Info</h2>
          <NotAvailable>
            Your billing details are kept with your organisation. Edit them in <Link href="/organizations" className="font-medium text-primary underline">My Organizations</Link>.
          </NotAvailable>
        </>
      )}
    </DashboardPage>
  );
}

/** Sample billing address for the Settings page's Billing tab (settings-page.tsx) until Core has a billing-address endpoint. */
export const SAMPLE_ADDRESS = {
  company: "Sample Trading L.L.C",
  line1: "Office 101, Example Tower, Business Bay",
  city: "Dubai",
  emirate: "Dubai",
  postcode: "00000",
  country: "United Arab Emirates",
  phone: "+971 4 000 0000",
  trn: "100000000000003",
};
