"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowRight, CircleHelp, ShoppingCart } from "lucide-react";
import { cn } from "@docflow/ui";
import {
  HR_PLANS, hrPlan, INVENTORY_PLANS, inventoryPlan, perLabel, priceFor, productInCart, SUITE_PLANS, suitePlan, updateSuite,
  useCart, type ModulePlanId, type SuiteCart,
} from "@/lib/cart";
import { useSelectedOrg } from "@/lib/orgs";
import {
  available, BigPrice, BillingToggle, btnOutline, btnPrimary, CheckList, comingSoon, included, InfoStrip, notYet, Panel, Pill,
  PlanTable, PurchaseFrame, SelectButton, Split, SummaryLine, Tile, TotalRow,
} from "./ui";

const STEPS = ["ERP plan", "Modules", "Cart", "Review and pay"];
const MY_PRODUCTS = { label: "My Products", href: "/products" };
const SUITE = { label: "DocFlow Suite", href: "/products/suite" };
const MODULES = { label: "Modules", href: "/products/suite/modules" };
const DEFAULT_SUITE: SuiteCart = { billing: "monthly", inCart: false };

/* ---------- Product overview ---------- */

export function SuiteOverview() {
  const cart = useCart();
  const org = useSelectedOrg();
  const inCart = productInCart(cart, "suite");

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "DocFlow Suite" }]} title="DocFlow Suite" subtitle="Explore functionality before configuring a subscription.">
      <section className="grid gap-6 rounded-2xl border border-border bg-white p-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <div className="flex items-start gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-xl font-medium text-white" aria-hidden>S</span>
            <div>
              <h2 className="m-0 text-2xl font-medium">DocFlow Suite</h2>
              <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {inCart ? <Pill tone="success">In cart</Pill> : <Pill>Not subscribed</Pill>} for {org}
              </p>
            </div>
          </div>
          <p className="m-0 mt-4 max-w-xl text-sm">ERP, accounting and operations for UAE businesses. ERP is required. HR and Inventory may be included in selected plans or purchased separately.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/products/suite/plan" className={btnPrimary}>View plans <ArrowRight className="size-4" aria-hidden /></Link>
            <a href="mailto:support@docflow.ae?subject=DocFlow%20Suite" className={btnOutline}>Talk to our team</a>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 self-start lg:w-80">
          <Tile label="ERP from" value="AED 79 / month" />
          <Tile label="Annual billing" value="2 months free" />
          <Tile label="HR from" value="AED 55 / month" />
          <Tile label="Inventory from" value="AED 60 / month" />
        </div>
      </section>

      <Panel title="Modules" subtitle="What is required, and what can be included or added.">
        <div className="grid gap-4 lg:grid-cols-3">
          <ModuleInfo name="ERP" pill={<Pill tone="violet">Required</Pill>} text="Accounting and operations. Every Suite subscription starts with an ERP plan." items={["Invoicing, credit and debit notes", "Bank, cash and journal entries", "Financial reports and UAE VAT"]} />
          <ModuleInfo name="HR" pill={<Pill tone="info">Included or paid</Pill>} text="Employee records and payroll-related functionality." items={["Core, Advanced and Prime", "Priced by number of employees", "AED 0 when your plan includes it"]} />
          <ModuleInfo name="Inventory" pill={<Pill tone="info">Included or paid</Pill>} text="Inventory management. Availability depends on the module tier." items={["Inventory Core available now", "Advanced and Prime coming soon", "AED 0 when your plan includes it"]} />
        </div>
      </Panel>

      <Panel title="How buying works">
        <ol className="m-0 grid list-none gap-4 p-0 lg:grid-cols-3">
          {[
            ["Choose an ERP plan", "Monthly or annual billing."],
            ["Configure modules once", "See what your plan includes; add paid modules if you need them."],
            ["Review and pay", "One cart for every DocFlow product."],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-3 rounded-xl bg-muted p-4">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-medium text-primary-foreground">{i + 1}</span>
              <div>
                <p className="m-0 text-sm font-medium">{title}</p>
                <p className="m-0 text-xs text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>
    </PurchaseFrame>
  );
}

function ModuleInfo({ name, pill, text, items }: { name: string; pill: ReactNode; text: string; items: string[] }) {
  return (
    <article className="rounded-2xl border border-border p-5">
      <h3 className="m-0 flex items-center gap-2 text-base font-medium">{name} {pill}</h3>
      <p className="m-0 mt-2 text-sm text-muted-foreground">{text}</p>
      <CheckList items={items} className="mt-3" />
    </article>
  );
}

/* ---------- Choose an ERP plan ---------- */

export function SuitePlanPage() {
  const router = useRouter();
  const cart = useCart();
  const org = useSelectedOrg();
  const suite = cart.suite ?? DEFAULT_SUITE;
  const { billing } = suite;
  const per = perLabel(billing);
  const chosen = suite.plan ? suitePlan(suite.plan) : undefined;

  return (
    <PurchaseFrame
      crumbs={[MY_PRODUCTS, SUITE, { label: "ERP plan" }]}
      title="Choose an ERP plan"
      subtitle={`${billing === "annually" ? "Annual" : "Monthly"} billing for DocFlow Suite. Prices exclude VAT.`}
      steps={STEPS}
      current={0}
    >
      <Split
        main={
          <Panel title="Choose an ERP plan" action={<BillingToggle value={billing} onChange={(b) => updateSuite((s) => ({ ...s, billing: b }))} />}>
            <PlanTable
              rows={["Users", "Storage", "Base ERP", "E-invoicing credits", "KYB Core", "Availability"]}
              cols={SUITE_PLANS.map((p) => ({
                id: p.id,
                selected: suite.plan === p.id,
                head: (
                  <>
                    <p className="m-0 mb-1 text-base font-medium">{p.name}</p>
                    {!p.available && <Pill className="mb-1">Coming soon</Pill>}
                    <BigPrice amount={priceFor(p.monthly, billing)} />
                    <p className="m-0 text-xs text-muted-foreground">/ {per}</p>
                    {billing === "annually" && <p className="m-0 mt-1 text-xs font-medium text-success">Save AED {p.monthly * 2}</p>}
                  </>
                ),
                cells: [p.users, p.storage, included, 100, p.kybCore ? included : <span className="text-muted-foreground">—</span>, p.available ? available : comingSoon],
                foot: p.available ? <SelectButton selected={suite.plan === p.id} onClick={() => updateSuite((s) => ({ ...s, plan: p.id }))} /> : notYet,
              }))}
            />
            <p className="m-0 mt-4 text-xs text-muted-foreground">Monthly and annual are two ways to pay for the same plans. Annual ERP billing: pay for 10 months, get 12.</p>
          </Panel>
        }
        aside={
          <Panel title="Your ERP plan" subtitle={`For ${org}`}>
            {chosen ? (
              <>
                <p className="m-0 text-xs text-muted-foreground">Selected</p>
                <p className="m-0 mt-1 text-xl font-medium">ERP {chosen.name}</p>
                <p className="m-0 text-sm">AED {priceFor(chosen.monthly, billing).toLocaleString("en-US")} / {per}</p>
                {billing === "annually" && <p className="m-0 text-xs font-medium text-success">Save AED {chosen.monthly * 2}</p>}
                <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
                  <dt className="text-muted-foreground">Billing</dt><dd className="m-0 font-medium">{billing === "annually" ? "Annual, 2 months free" : "Monthly"}</dd>
                  <dt className="text-muted-foreground">Users</dt><dd className="m-0 font-medium">{chosen.users}</dd>
                  <dt className="text-muted-foreground">Storage</dt><dd className="m-0 font-medium">{chosen.storage}</dd>
                </dl>
              </>
            ) : (
              <p className="m-0 text-sm text-muted-foreground">Select an ERP plan to continue.</p>
            )}
            <button type="button" className={cn(btnPrimary, "mt-5 h-11 w-full")} disabled={!chosen} onClick={() => router.push("/products/suite/modules")}>
              Continue to modules <ArrowRight className="size-4" aria-hidden />
            </button>
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT. You choose HR and Inventory next.</p>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/** Module pages need an ERP plan first. */
function NeedsErpPlan() {
  return (
    <Panel title="Choose an ERP plan first">
      <p className="m-0 mb-4 text-sm text-muted-foreground">Every Suite subscription starts with an ERP plan. HR and Inventory are configured after it.</p>
      <Link href="/products/suite/plan" className={btnPrimary}>Choose an ERP plan</Link>
    </Panel>
  );
}

/* ---------- Configure Suite modules ---------- */

export function SuiteModules() {
  const router = useRouter();
  const cart = useCart();
  const org = useSelectedOrg();
  const suite = cart.suite ?? DEFAULT_SUITE;
  const erp = suite.plan ? suitePlan(suite.plan) : undefined;
  const hr = suite.hr ? hrPlan(suite.hr) : undefined;
  const inv = suite.inventory ? inventoryPlan(suite.inventory) : undefined;
  const per = perLabel(suite.billing);
  const erpPrice = erp ? priceFor(erp.monthly, suite.billing) : 0;
  const modulesMonthly = (hr?.monthly ?? 0) + (inv?.monthly ?? 0);
  const annual = suite.billing === "annually";

  const addToCart = () => {
    updateSuite((s) => ({ ...s, inCart: true }));
    router.push("/products/cart");
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, SUITE, { label: "Modules" }]} title="Configure Suite modules" subtitle="Select optional modules once, after choosing your ERP plan." steps={STEPS} current={1}>
      {!erp ? <NeedsErpPlan /> : (
        <Split
          main={
            <>
              <ModuleCard title={<>ERP {erp.name} <Pill tone="violet">Required</Pill></>} price={`AED ${erpPrice.toLocaleString("en-US")} / ${per}`} text={`Selected ${annual ? "annual" : "monthly"} plan · ${erp.users} users, ${erp.storage} storage`} selected={`${erp.name}, ${annual ? "annual" : "monthly"}`}>
                <Link href="/products/suite/plan" className={btnOutline}>Change plan</Link>
              </ModuleCard>

              <section className="rounded-2xl border border-success-border bg-success-soft/60 p-5">
                <h3 className="m-0 flex items-center gap-2 text-lg font-medium">Included in your plan <Pill tone="success">AED 0</Pill></h3>
                <CheckList items={["E-invoicing, 100 credits", "Goods receipt and delivery notes", `${erp.users} users and ${erp.storage} storage`]} className="mt-3" />
                <p className="m-0 mt-3 text-xs text-muted-foreground">Included modules are never charged. If your plan includes HR or Inventory, it shows here at AED 0.</p>
              </section>

              <ModuleCard
                title={<>HR <Pill tone="info">Optional, paid</Pill></>}
                price={hr ? `AED ${hr.monthly} / month` : undefined}
                text={`Not included in ERP ${erp.name}. Core 55 · Advanced 110 · Prime 210 AED / month.`}
                selected={hr ? `HR ${hr.name} · ${hr.employees.toLowerCase()} employees, ${hr.storage}` : undefined}
              >
                <Link href="/products/suite/hr" className={btnPrimary}>{hr ? "Change HR plan" : "Select HR plan"}</Link>
                {hr && <button type="button" className={btnOutline} onClick={() => updateSuite((s) => ({ ...s, hr: undefined }))}>Remove HR</button>}
              </ModuleCard>

              <ModuleCard
                title={<>Inventory <Pill tone="info">Optional, paid</Pill></>}
                text={`Not included in ERP ${erp.name}. Core 60 AED / month. Advanced 120 and Prime 165: coming soon.`}
                priceLine={inv ? `AED ${inv.monthly} / month` : undefined}
                selected={inv ? `Inventory ${inv.name}` : undefined}
              >
                <Link href="/products/suite/inventory" className={btnPrimary}>{inv ? "Change Inventory plan" : "Select Inventory plan"}</Link>
                {inv && <button type="button" className={btnOutline} onClick={() => updateSuite((s) => ({ ...s, inventory: undefined }))}>Remove Inventory</button>}
              </ModuleCard>

              <section className="rounded-2xl border border-dashed border-input p-5">
                <h3 className="m-0 flex items-center gap-2 text-base font-medium text-muted-foreground">Coming soon <Pill>Not available yet</Pill></h3>
                <p className="m-0 mt-2 text-xs text-muted-foreground">Prime and Apex plans · Inventory Advanced and Prime · KYB Core included with Apex · Payroll and gratuity from Prime.</p>
              </section>
            </>
          }
          aside={
            <Panel title="Subscription summary" subtitle={`For ${org}`}>
              <div className="space-y-4">
                <SummaryLine name={`ERP ${erp.name}`} detail={annual ? "Annual" : "Monthly"} amount={`AED ${erpPrice.toLocaleString("en-US")}`} />
                <SummaryLine name="Included in your plan" detail="E-invoicing credits, delivery notes" amount={<span className="text-success">AED 0</span>} />
                {hr && <SummaryLine name={`HR ${hr.name}`} detail="Monthly, with Suite" amount={`AED ${hr.monthly}`} />}
                {inv && <SummaryLine name={`Inventory ${inv.name}`} detail="Monthly, with Suite" amount={`AED ${inv.monthly}`} />}
              </div>
              <div className="mt-5 space-y-3">
                {annual ? (
                  <>
                    <TotalRow label="Total per year" amount={`AED ${erpPrice.toLocaleString("en-US")}`} />
                    {modulesMonthly > 0 && <TotalRow label="Total per month" amount={`AED ${modulesMonthly}`} />}
                  </>
                ) : (
                  <TotalRow label="Total per month" amount={`AED ${erpPrice + modulesMonthly}`} />
                )}
              </div>
              <p className="m-0 mt-4 rounded-lg bg-success-soft px-3 py-2 text-xs text-success">ERP {erpPrice.toLocaleString("en-US")} + eligible paid modules only. Included modules: AED 0.</p>
              <button type="button" className={cn(btnPrimary, "mt-4 h-11 w-full")} onClick={addToCart}>
                <ShoppingCart className="size-4" aria-hidden /> {suite.inCart ? "Update cart" : "Add to cart"}
              </button>
              <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT. Change modules later in Subscriptions.</p>
            </Panel>
          }
        />
      )}
    </PurchaseFrame>
  );
}

function ModuleCard({ title, price, priceLine, text, selected, children }: { title: ReactNode; price?: string; priceLine?: string; text: string; selected?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="m-0 flex items-center gap-2 text-lg font-medium">{title}</h3>
        {price && <p className="m-0 font-medium">{price}</p>}
      </div>
      <p className="m-0 mt-1 text-xs text-muted-foreground">{text}</p>
      {priceLine && <p className="m-0 mt-2 font-medium">{priceLine}</p>}
      <p className="m-0 mt-3 rounded-xl bg-muted px-4 py-2.5 text-sm">
        <span className="text-muted-foreground">Selected:</span> <span className="font-medium">{selected ?? "Not added"}</span>
      </p>
      <div className="mt-4 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

/* ---------- Choose an HR / Inventory plan ---------- */

function ModulePlanPage({ module }: { module: "hr" | "inventory" }) {
  const router = useRouter();
  const cart = useCart();
  const suite = cart.suite ?? DEFAULT_SUITE;
  const erp = suite.plan ? suitePlan(suite.plan) : undefined;
  const isHr = module === "hr";
  const label = isHr ? "HR" : "Inventory";
  const plans = isHr ? HR_PLANS : INVENTORY_PLANS;
  const [pick, setPick] = useState<ModulePlanId | undefined>(suite[module] ?? plans.find((p) => p.available)?.id);
  const chosen = plans.find((p) => p.id === pick);

  const confirm = () => {
    updateSuite((s) => ({ ...s, [module]: pick }));
    router.push("/products/suite/modules");
  };

  return (
    <PurchaseFrame
      crumbs={[MY_PRODUCTS, SUITE, MODULES, { label: `Choose an ${label} plan` }]}
      title={`Choose an ${label} plan`}
      subtitle={isHr ? "Paid selection is shown only when HR is not already included in your ERP plan." : "Only tiers that are available can be selected."}
      steps={STEPS}
      current={1}
    >
      {!erp ? <NeedsErpPlan /> : (
        <Split
          main={
            <>
              <InfoStrip icon={<CircleHelp />}>
                {isHr ? (
                  <>HR is <strong className="font-medium">not included</strong> in ERP {erp.name}, so it is a paid module. When an ERP plan includes HR, this screen shows <em>Included in your plan</em> and AED 0.</>
                ) : (
                  <>Inventory is <strong className="font-medium">not included</strong> in ERP {erp.name}. Coming-soon tiers cannot be purchased.</>
                )}
              </InfoStrip>
              <Panel title={`Choose an ${label} plan`}>
                <PlanTable
                  rows={isHr ? ["Employees", "Storage", "Billing", "Availability"] : ["Availability", "Billing"]}
                  cols={plans.map((p) => ({
                    id: p.id,
                    selected: pick === p.id,
                    head: (
                      <>
                        <p className="m-0 mb-1 text-base font-medium">{label} {p.name}</p>
                        {!p.available && <Pill className="mb-1">Coming soon</Pill>}
                        <BigPrice amount={p.monthly} per="month" />
                      </>
                    ),
                    cells: isHr
                      ? [hrPlan(p.id).employees, hrPlan(p.id).storage, "With Suite", available]
                      : [p.available ? available : comingSoon, "With Suite"],
                    foot: p.available ? <SelectButton selected={pick === p.id} onClick={() => setPick(p.id)} /> : notYet,
                  }))}
                />
              </Panel>
            </>
          }
          aside={
            <Panel title="Your selection" subtitle={`DocFlow Suite · ERP ${erp.name}`}>
              {chosen ? (
                <>
                  <p className="m-0 text-xs text-muted-foreground">Selected</p>
                  <p className="m-0 mt-1 text-xl font-medium">{label} {chosen.name}</p>
                  <p className="m-0 text-sm">AED {chosen.monthly} / month</p>
                </>
              ) : (
                <p className="m-0 text-sm text-muted-foreground">Select a plan.</p>
              )}
              <button type="button" className={cn(btnPrimary, "mt-5 h-11 w-full")} disabled={!chosen} onClick={confirm}>Confirm selection</button>
              <Link href="/products/suite/modules" className={cn(btnOutline, "mt-3 h-11 w-full")}>Back without changes</Link>
              <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Billed with your DocFlow Suite subscription. Prices exclude 5% VAT.</p>
            </Panel>
          }
        />
      )}
    </PurchaseFrame>
  );
}

export const SuiteHrPlan = () => <ModulePlanPage module="hr" />;
export const SuiteInventoryPlan = () => <ModulePlanPage module="inventory" />;
