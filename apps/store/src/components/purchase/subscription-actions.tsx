"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@docflow/ui";
import { aed, dateLabel } from "@/lib/format";
import {
  cancelScheduledDowngrade, cancelSubscription, previewUpgrade, resumeSubscription, scheduleDowngrade, upgradeSubscription,
  type ManagedSubscription, type PlanOption, type UpgradePreview,
} from "@/lib/billing-api";
import { ConfirmModal, Modal } from "../members/modal";
import { btnOutline, btnPrimary } from "./ui";

/* The Action cell of "Subscriptions and renewals". What is offered comes from Core (dashboard `actions`):
 *  - Upgrade: other plans of the same product priced above the current one (none on the top plan, none for a one-plan product)
 *  - Downgrade: plans priced below (none on the lowest plan); takes effect at the renewal
 *  - Cancel / Resume: cancel at the end of the paid period, or withdraw that
 *  - Add capacity: only for products sold by credits (AML) */

/** Products whose capacity is bought as credits on top of the plan. */
export const CAPACITY_PRODUCTS: Record<string, string> = { aml: "/subscriptions/aml" };

const small = cn(btnOutline, "h-8 rounded-full px-3 text-xs");
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

export function SubscriptionActions({ sub, orgId, onChanged }: { sub: ManagedSubscription; orgId: string; onChanged: () => void }) {
  const [change, setChange] = useState<"upgrade" | "downgrade" | null>(null);
  const [confirm, setConfirm] = useState<"cancel" | "resume" | "keep" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const a = sub.actions;
  const capacity = CAPACITY_PRODUCTS[sub.productCode];
  const nothing = !a.upgrade.length && !a.downgrade.length && !a.cancel && !a.resume && !capacity;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await fn(); setConfirm(null); onChanged(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  const confirmCopy = {
    cancel: { title: "Cancel subscription", label: "Cancel subscription", message: `${sub.planName} stays active until ${sub.renewalDate ? dateLabel(sub.renewalDate) : "the end of the paid period"}, then ends. You can resume it before then.`, fn: () => cancelSubscription(orgId, sub.id) },
    resume: { title: "Resume subscription", label: "Resume", message: "Your subscription will renew as usual at the end of the period.", fn: () => resumeSubscription(orgId, sub.id) },
    keep: { title: "Keep current plan", label: "Keep current plan", message: `The scheduled move to ${sub.pendingChange?.planName ?? "another plan"} will be withdrawn. You stay on ${sub.planName}.`, fn: () => cancelScheduledDowngrade(orgId, sub.id) },
  };
  const c = confirm ? confirmCopy[confirm] : null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {nothing && <Link href={`/products/${sub.productCode}`} className={small}>View</Link>}
        {a.upgrade.length > 0 && <button type="button" className={cn(btnPrimary, "h-8 rounded-full px-3 text-xs")} onClick={() => setChange("upgrade")}>Upgrade</button>}
        {a.downgrade.length > 0 && !sub.pendingChange && <button type="button" className={small} onClick={() => setChange("downgrade")}>Downgrade</button>}
        {capacity && <Link href={capacity} className={small}>Add capacity</Link>}
        {a.cancel && <button type="button" className={cn(small, "text-destructive")} onClick={() => setConfirm("cancel")}>Cancel</button>}
        {a.resume && <button type="button" className={small} onClick={() => setConfirm("resume")}>Resume</button>}
      </div>
      {sub.pendingChange && (
        <p className="m-0 text-xs text-muted-foreground">
          Moves to {sub.pendingChange.planName}{sub.pendingChange.at ? ` on ${dateLabel(sub.pendingChange.at)}` : " at renewal"}.{" "}
          <button type="button" className="font-medium text-primary underline" onClick={() => setConfirm("keep")}>Keep {sub.planName}</button>
        </p>
      )}

      {c && (
        <ConfirmModal open title={c.title} confirmLabel={busy ? "Working…" : c.label} busy={busy}
          message={error ?? c.message}
          onConfirm={() => void run(c.fn)} onClose={() => { setConfirm(null); setError(null); }} />
      )}
      {change && <PlanChangeModal kind={change} sub={sub} orgId={orgId} onClose={() => setChange(null)} onDone={() => { setChange(null); onChanged(); }} />}
    </div>
  );
}

/** Choose the new plan. Upgrade: priced by Core (pro-rata now, full price from renewal) and paid now. Downgrade: scheduled for the renewal. */
function PlanChangeModal({ kind, sub, orgId, onClose, onDone }: { kind: "upgrade" | "downgrade"; sub: ManagedSubscription; orgId: string; onClose: () => void; onDone: () => void }) {
  const plans: PlanOption[] = kind === "upgrade" ? sub.actions.upgrade : sub.actions.downgrade;
  // upgrade lists cheapest first (the next tier up); downgrade defaults to the tier just below
  const [planId, setPlanId] = useState(kind === "upgrade" ? plans[0]?.planId : plans[plans.length - 1]?.planId);
  const [preview, setPreview] = useState<UpgradePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proformaId, setProformaId] = useState<string | null>(null);

  useEffect(() => {
    if (kind !== "upgrade" || !planId) return;
    let alive = true;
    setPreview(null); setError(null);
    previewUpgrade(orgId, sub.id, planId).then((p) => alive && setPreview(p), (e) => alive && setError(errText(e)));
    return () => { alive = false; };
  }, [kind, planId, orgId, sub.id]);

  async function submit() {
    if (!planId) return;
    setBusy(true); setError(null);
    try {
      if (kind === "downgrade") { await scheduleDowngrade(orgId, sub.id, planId); onDone(); return; }
      const r = await upgradeSubscription(orgId, sub.id, planId, preview?.proration.total);
      if (r.status === "awaiting_transfer" && r.proformaId) setProformaId(r.proformaId);
      else onDone();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  const title = kind === "upgrade" ? `Upgrade ${sub.planName}` : `Downgrade ${sub.planName}`;

  if (proformaId) {
    return (
      <Modal open title="Pay by bank transfer to finish the upgrade" onClose={onDone} footer={<Link href={`/products/checkout/proforma?proforma=${proformaId}`} className={btnPrimary}>View proforma invoice</Link>}>
        <p className="m-0 text-sm text-muted-foreground">We issued a proforma for the pro-rata amount. Your new plan starts as soon as finance confirms the transfer.</p>
      </Modal>
    );
  }

  return (
    <Modal open title={title} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className="h-10 rounded-full border border-border px-5 text-sm font-medium hover:bg-muted">Back</button>
      <button type="button" onClick={() => void submit()} disabled={busy || !planId || (kind === "upgrade" && !preview)} className={cn(btnPrimary, "h-10 disabled:opacity-60")}>
        {busy ? "Working…" : kind === "upgrade" ? "Upgrade now" : "Schedule downgrade"}
      </button>
    </>}>
      <fieldset className="m-0 space-y-2 border-0 p-0">
        <legend className="mb-2 text-sm text-muted-foreground">Choose your new plan</legend>
        {plans.map((p) => (
          <label key={p.planId} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm", planId === p.planId ? "border-primary bg-primary/5" : "border-border")}>
            <input type="radio" name="plan" value={p.planId} checked={planId === p.planId} onChange={() => setPlanId(p.planId)} />
            <span className="font-medium">{p.name}</span>
          </label>
        ))}
      </fieldset>

      {kind === "upgrade" ? (
        preview ? (
          <dl className="m-0 grid grid-cols-[1fr_auto] gap-y-1.5 rounded-xl bg-muted p-4 text-sm">
            <dt className="text-muted-foreground">Due now (pro-rata, incl. VAT)</dt><dd className="m-0 font-medium">{aed(preview.proration.total, true)}</dd>
            <dt className="text-muted-foreground">From {preview.periodEnd ? dateLabel(preview.periodEnd) : "renewal"}</dt><dd className="m-0 font-medium">{aed(preview.nextInvoice.total, true)} incl. VAT</dd>
            <dd className="col-span-2 m-0 mt-1 text-xs text-muted-foreground">
              {preview.paymentMethod === "card" ? "Charged to your saved card. The new plan starts right away." : "We issue a proforma invoice. The new plan starts when finance confirms your transfer."}
            </dd>
          </dl>
        ) : !error && <p className="m-0 text-sm text-muted-foreground">Calculating price…</p>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">
          You keep {sub.planName} until {sub.renewalDate ? dateLabel(sub.renewalDate) : "the end of the paid period"}. The new plan starts at renewal. Your current usage must fit the new plan.
        </p>
      )}
      {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
    </Modal>
  );
}
