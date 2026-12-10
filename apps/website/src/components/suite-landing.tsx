"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@docflow/ui";
import { BillingToggle, btnDark, btnSoft, Chevron, Cta, Faq, Heading, Hero, LandingRoot, Lead, muted, ink, NumberedSection, Section, SoonBadge, STORE_URL } from "./landing-parts";

/**
 * Public landing page for DocFlow Suite: plans and prices.
 * Built from the design "Suite · Plans and pricing" (Main.dc.html); colours, sizes and spacing follow it exactly.
 * The site's own Navbar and Footer wrap it (see app/suite/page.tsx). Buying continues in My DocFlow (the store).
 */

const BUY_URL = `${STORE_URL}/products/suite/plan`;
const TALK_URL = "mailto:support@docflow.ae?subject=DocFlow%20Suite";
const NOTIFY_URL = (plan: string) => `mailto:support@docflow.ae?subject=${encodeURIComponent(`Notify me: DocFlow Suite ${plan}`)}`;

/* ---------- Data (from the design) ---------- */

type Plan = {
  name: string;
  monthly: string;
  yearly: string;
  size: string;
  lead: string;
  items: string[];
  soon?: boolean;
};

const PLANS: Plan[] = [
  {
    name: "Core",
    monthly: "79",
    yearly: "790",
    size: "2 users, 15 GB storage",
    lead: "Includes",
    items: [
      "Sales and purchase invoicing, credit and debit notes",
      "Bank, cash and journal entries",
      "Financial reports: P&L, balance sheet, cash flow",
      "UAE VAT returns and compliance",
      "Fixed asset register",
      "Goods receipt and delivery notes",
      "E-invoicing with 100 free credits",
      "Document attachments"
    ]
  },
  {
    name: "Advanced",
    monthly: "129",
    yearly: "1,290",
    size: "3 users, 20 GB storage",
    lead: "Everything in Core, plus",
    items: [
      "Post-dated cheque management",
      "Deferred revenue and expense",
      "Sales and supplier quotations and proformas",
      "Automated depreciation and full asset module",
      "Bank reconciliation",
      "Corporate tax",
      "Item bundles and price lists",
      "Sales and purchasing reports"
    ]
  },
  {
    name: "Prime",
    monthly: "179",
    yearly: "1,790",
    size: "5 users, 30 GB storage",
    lead: "Everything in Advanced, plus",
    soon: true,
    items: [
      "Retention payments and loan management",
      "Budgeting",
      "Subcontracting",
      "Material requests and RFQs",
      "Sales person tracking and reports",
      "Multi-currency, customer and supplier in one account",
      "Recurring invoices and subscriptions",
      "Payroll, contracts, deductions and gratuity"
    ]
  },
  {
    name: "Apex",
    monthly: "249",
    yearly: "2,490",
    size: "8 users, 50 GB storage",
    lead: "Everything in Prime, plus",
    soon: true,
    items: ["Manufacturing", "Projects and timesheets", "Quality management", "KYB Core (non-AML) included", "Automatic recording of purchase e-invoices"]
  }
];

const Y = true;
const N = false;
/** [feature, Core, Advanced, Prime, Apex]: text, or true/false for included/not included. */
const COMPARE: [string, ...(string | boolean)[]][] = [
  ["Users included", "2", "3", "5", "8"],
  ["Storage", "15 GB", "20 GB", "30 GB", "50 GB"],
  ["Invoicing, credit and debit notes", Y, Y, Y, Y],
  ["Bank, cash and journal entries", Y, Y, Y, Y],
  ["Financial statements and reports", Y, Y, Y, Y],
  ["UAE VAT returns and compliance", Y, Y, Y, Y],
  ["E-invoicing (100 free credits)", Y, Y, Y, Y],
  ["Fixed asset register", Y, Y, Y, Y],
  ["Goods receipt and delivery notes", Y, Y, Y, Y],
  ["Document attachments", Y, Y, Y, Y],
  ["Post-dated cheques", N, Y, Y, Y],
  ["Bank reconciliation", N, Y, Y, Y],
  ["Corporate tax", N, Y, Y, Y],
  ["Automated depreciation", N, Y, Y, Y],
  ["Quotations and proformas", N, Y, Y, Y],
  ["Item bundles and price lists", N, Y, Y, Y],
  ["Budgeting", N, N, Y, Y],
  ["Multi-currency", N, N, Y, Y],
  ["Recurring invoices", N, N, Y, Y],
  ["Payroll and gratuity", N, N, Y, Y],
  ["Subcontracting", N, N, Y, Y],
  ["Material requests and RFQs", N, N, Y, Y],
  ["Manufacturing", N, N, N, Y],
  ["Projects", N, N, N, Y],
  ["Quality management", N, N, N, Y]
];

const PACKS: [credits: string, price: string, per: string][] = [
  ["50", "20", "0.40"],
  ["100", "38", "0.38"],
  ["250", "90", "0.36"],
  ["500", "170", "0.34"],
  ["1,000", "320", "0.32"],
  ["2,500", "750", "0.30"],
  ["5,000", "1,400", "0.28"],
  ["7,500", "1,950", "0.26"],
  ["10,000", "2,400", "0.24"]
];

const GUIDE: [title: string, text: string][] = [
  ["Core, 79 AED", "You need invoicing, VAT, banking and financial reports."],
  ["Advanced, 129 AED", "You also need quotations, bank reconciliation, post-dated cheques or corporate tax."],
  ["Prime, 179 AED (coming soon)", "You run budgets, payroll, multi-currency or subcontracting."],
  ["Apex, 249 AED (coming soon)", "You need manufacturing, projects or quality management."],
  ["Custom plan", "You have a larger team or requirements beyond Apex."]
];

const FAQ: [question: string, answer: string][] = [
  ["Can I pay annually?", "Yes. If you pay annually, you get 2 months free on every plan. Core is 790 AED, Advanced 1,290 AED, Prime 1,790 AED and Apex 2,490 AED a year."],
  ["Is e-invoicing included in every plan?", "Yes. Every plan includes 100 free e-invoicing credits. You can buy more credits in packs from 50 to 10,000."],
  ["Are Inventory, HR and CRM included in the plans?", "No. They are add-on modules with their own prices. You can add them when you need them."],
  ["How do I buy a plan?", "Log in to My DocFlow and choose your plan."],
  ["When can I start using DocFlow Suite?", "The public launch is planned for January 2027. Prime and Apex are coming soon. Create your My DocFlow account to get early access."]
];

/* ---------- Sections ---------- */

function PlanCard({ plan, annual }: { plan: Plan; annual: boolean }) {
  return (
    <div className="flex flex-col gap-[18px] rounded-[20px] bg-[#F8F8FC] p-[30px]">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className={cn("m-0 text-[22px] font-medium tracking-[-0.8px]", ink)}>{plan.name}</h3>
        {plan.soon && <SoonBadge />}
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={cn("text-[44px] font-medium leading-[1.1] tracking-[-2px]", ink)}>{annual ? plan.yearly : plan.monthly}</span>
          <span className={cn("text-base tracking-[-0.48px]", muted)}>{annual ? "AED / year" : "AED / month"}</span>
        </div>
        <span className={cn("text-[15px] tracking-[-0.45px]", muted)}>{annual ? "Billed yearly, 2 months free" : `or ${plan.yearly} AED a year`}</span>
      </div>
      <span className={cn("text-base font-medium tracking-[-0.48px]", ink)}>{plan.size}</span>
      <div className="h-px bg-[#E6E6F0]" />
      <span className={cn("text-base font-medium tracking-[-0.48px]", ink)}>{plan.lead}</span>
      <ul className={cn("m-0 flex list-disc flex-col gap-2 ps-[18px] text-base leading-[1.45] tracking-[-0.48px]", muted)}>
        {plan.items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-auto flex pt-2">
        {plan.soon ? (
          <a href={NOTIFY_URL(plan.name)} className={cn(btnSoft, "w-full")}>
            Notify me
          </a>
        ) : (
          <a href={BUY_URL} className={cn(btnDark, "w-full")}>
            Buy in My DocFlow <Chevron />
          </a>
        )}
      </div>
    </div>
  );
}

function Plans() {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="plans" className="scroll-mt-6 bg-white px-6 pb-[100px] pt-10">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-12">
        <div className="flex flex-col gap-7">
          <Heading title="Choose your plan" text={<Lead>Each plan includes everything in the plan before it. All prices are in AED.</Lead>} />
          <BillingToggle annual={annual} onChange={setAnnual} />
        </div>
        <div className="grid items-stretch gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
          {PLANS.map(p => (
            <PlanCard key={p.name} plan={p} annual={annual} />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[20px] border border-[#E6E6F0] px-[30px] py-[26px]">
          <div className="flex flex-col gap-1">
            <h3 className={cn("m-0 text-[22px] font-medium tracking-[-0.8px]", ink)}>Custom plan</h3>
            <span className={cn("text-base tracking-[-0.48px]", muted)}>For a larger team or requirements beyond Apex. Talk to our team and we will prepare a plan for you.</span>
          </div>
          <a href={TALK_URL} className={btnSoft}>
            Talk to our team
          </a>
        </div>
      </div>
    </section>
  );
}

function CompareCell({ value }: { value: string | boolean }) {
  if (typeof value === "string") return <>{value}</>;
  return (
    <span role="img" aria-label={value ? "Included" : "Not included"}>
      {value ? "●" : "—"}
    </span>
  );
}

function Compare() {
  return (
    <Section>
      <Heading title="Compare plans" text={<Lead>See which features are included in each plan. Prime and Apex are coming soon.</Lead>} />
      <div className="overflow-x-auto rounded-[20px] bg-[#F8F8FC] px-[30px] py-2.5">
        <table className="w-full min-w-[640px] border-collapse text-base tracking-[-0.48px]">
          <thead>
            <tr className="text-start">
              <th scope="col" className={cn("py-[18px] text-start font-medium", ink)}>
                Feature
              </th>
              {PLANS.map(p => (
                <th key={p.name} scope="col" className={cn("w-[120px] px-2 py-[18px] text-center font-medium", ink)}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([feature, ...cells]) => (
              <tr key={feature} className="border-t border-[#E6E6F0]">
                <th scope="row" className={cn("py-3.5 text-start font-normal", muted)}>
                  {feature}
                </th>
                {cells.map((v, i) => (
                  <td key={i} className="px-2 py-3.5 text-center text-[#8765D7]">
                    <CompareCell value={v} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function AddonRow({ name, price, aside }: { name: string; price: string; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#E6E6F0] py-4">
      <div className="flex flex-col">
        <span className={cn("text-base font-medium", ink)}>{name}</span>
        <span className={cn("text-base", muted)}>{price}</span>
      </div>
      {aside}
    </div>
  );
}

function AddonCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[22px] rounded-[20px] bg-[#F8F8FC] p-[30px]">
      {icon}
      <h3 className={cn("m-0 text-[22px] font-medium tracking-[-0.8px]", ink)}>{title}</h3>
      {children}
    </div>
  );
}

const iconProps = { "aria-hidden": true, width: 34, height: 34, viewBox: "0 0 24 24", fill: "none", stroke: "#8765D7", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Addons() {
  const size = (text: string) => <span className={cn("text-sm", muted)}>{text}</span>;
  return (
    <Section>
      <Heading title="Add-on modules" text={<Lead>Inventory, HR and CRM are priced separately and use the same plan names as DocFlow Suite. Prices are per month in AED.</Lead>} />
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
        <AddonCard
          title="Inventory"
          icon={
            <svg {...iconProps}>
              <path d="M12 2l9 5v10l-9 5-9-5V7z" />
              <path d="M3 7l9 5 9-5M12 12v10" />
            </svg>
          }
        >
          <div className="flex flex-col">
            <AddonRow name="Core" price="60 + VAT / month" />
            <AddonRow name="Advanced" price="120 + VAT / month" aside={<SoonBadge />} />
            <AddonRow name="Prime" price="165 + VAT / month" aside={<SoonBadge />} />
          </div>
        </AddonCard>
        <AddonCard
          title="HR"
          icon={
            <svg {...iconProps}>
              <circle cx="9" cy="8" r="3.5" />
              <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.6 3 5.2" />
            </svg>
          }
        >
          <div className="flex flex-col">
            <AddonRow name="Core" price="55 / month" aside={size("50 employees, 5 GB")} />
            <AddonRow name="Advanced" price="110 / month" aside={size("100 employees, 10 GB")} />
            <AddonRow name="Prime" price="210 / month" aside={size("300 employees, 25 GB")} />
          </div>
        </AddonCard>
        <AddonCard
          title="CRM workspace"
          icon={
            <svg {...iconProps}>
              <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
            </svg>
          }
        >
          <div className="flex flex-col">
            <AddonRow name="One plan" price="600 + VAT / month" aside={<SoonBadge />} />
            <p className={cn("m-0 text-base", muted)}>Leads, opportunities and campaigns.</p>
          </div>
          <a href="/workspace" className="mt-auto py-1.5 font-medium text-[#8765D7] hover:text-[#271F36]">
            See Workspace prices
          </a>
        </AddonCard>
      </div>
    </Section>
  );
}

function Credits() {
  return (
    <Section>
      <div className="flex flex-wrap items-start gap-x-20 gap-y-10">
        <div className="flex flex-[1_1_340px] flex-col gap-3.5">
          <Heading align="start" title="E-invoicing credits" />
          <Lead center={false}>Every plan includes 100 free e-invoicing credits. If you need more, you can buy a credit pack. The larger the pack, the lower the price per credit.</Lead>
          <Lead center={false}>Credit packs are available only with DocFlow Suite.</Lead>
        </div>
        <div className="min-w-0 flex-[1.4_1_480px] overflow-x-auto rounded-[20px] bg-[#F8F8FC] px-[30px] py-2.5">
          <table className="w-full border-collapse text-base tracking-[-0.48px]">
            <thead>
              <tr>
                <th scope="col" className={cn("py-[18px] text-start font-medium", ink)}>
                  Credits
                </th>
                <th scope="col" className={cn("py-[18px] text-end font-medium", ink)}>
                  Pack price, AED
                </th>
                <th scope="col" className={cn("py-[18px] text-end font-medium", ink)}>
                  Per credit, AED
                </th>
              </tr>
            </thead>
            <tbody>
              {PACKS.map(([credits, price, per]) => (
                <tr key={credits} className="border-t border-[#E6E6F0]">
                  <td className={cn("py-[13px]", ink)}>{credits}</td>
                  <td className={cn("py-[13px] text-end", muted)}>{price}</td>
                  <td className={cn("py-[13px] text-end", muted)}>{per}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  );
}

export function SuiteLanding() {
  return (
    <LandingRoot>
      <Hero
        badge="Coming January 2027"
        title="DocFlow Suite plans and prices"
        text="Accounting, UAE VAT and operations in one platform. Start with what you need today and move to the next plan as your business grows."
      />
      <Plans />
      <Compare />
      <Addons />
      <Credits />
      <NumberedSection title="Which plan is right for you?" lead="Start with the first question that describes your business. Prices are per month in AED." items={GUIDE} />
      <Faq items={FAQ} />
      <Cta text="Choose your plan in My DocFlow, or talk to our team about which plan fits your business." href={BUY_URL} />
    </LandingRoot>
  );
}
