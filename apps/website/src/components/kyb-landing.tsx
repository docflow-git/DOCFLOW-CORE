"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@docflow/ui";
import { BillingToggle, btnDark, btnSoft, Chevron, Cta, Faq, Heading, Hero, LandingRoot, Lead, muted, ink, NumberedSection, Section, SoonBadge, STORE_URL } from "./landing-parts";

/**
 * Public landing page for DocFlow KYB: plans and prices.
 * Built from the design "KYB · Plans and pricing" (KYB.dc.html); colours, sizes and spacing follow it exactly.
 * The site's own Navbar and Footer wrap it (see app/kyb/page.tsx). Buying continues in My DocFlow (the store).
 */

const BUY_URL = `${STORE_URL}/products/kyb`;
const ADDON_URL = `${STORE_URL}/products/kyb/add-ons`;
const NOTIFY_URL = `mailto:support@docflow.ae?subject=${encodeURIComponent("Notify me: DocFlow KYB AML screening")}`;

/* ---------- Data (from the design) ---------- */

type Price = { monthly: string; yearly: string };
const CORE: Price = { monthly: "42 + VAT", yearly: "420 + VAT" };
const ADDON: Price = { monthly: "10 + VAT", yearly: "100 + VAT" };

const AML_PACKS: [name: string, price: string, credits: string][] = [
  ["Core", "750 AED", "100 credits"],
  ["Advanced", "1,350 AED", "250 credits"],
  ["Prime", "2,250 AED", "500 credits"]
];

const RENEWAL: [title: string, text: string][] = [
  ["KYB Core, month 3", "Access is blocked."],
  ["KYB Core, month 13", "Your data is kept until this point."],
  ["AML screening", "If you do not renew, a storage fee of AED 100 a year keeps the data."]
];

const FAQ: [question: string, answer: string][] = [
  ["Is AML screening included in KYB Core?", "No. KYB Core does not include AML screening. AML name screening is a separate credit module and is coming soon."],
  ["Can I pay annually?", "Yes. If you pay annually, you get 2 months free. KYB Core is 420 AED + VAT a year and the add-on is 100 AED + VAT a year."],
  ["What is the difference between KYC, KYB and KYS?", "KYC checks individual customers, KYB checks companies and their owners, and KYS checks suppliers. DocFlow KYB covers all three, together with AML screening."],
  ["Does DocFlow KYB help with goAML?", "Yes. DocFlow KYB tracks goAML records alongside audit trails and PDF summaries."],
  ["How do I buy a plan?", "Log in to My DocFlow and choose your plan."],
  ["When can I start using DocFlow KYB?", "The public launch is planned for January 2027. Create your My DocFlow account to get early access."]
];

const iconProps = { "aria-hidden": true, width: 34, height: 34, viewBox: "0 0 24 24", fill: "none", stroke: "#8765D7", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const FEATURES: [icon: ReactNode, text: string][] = [
  [
    <svg key="i" {...iconProps}>
      <circle cx="10" cy="7" r="3.5" />
      <path d="M3.5 20c.8-3.5 3.4-5.5 6.5-5.5M15 18l2 2 4-4" />
    </svg>,
    "Onboard customers digitally with smart forms, ID data extraction and signed declarations."
  ],
  [
    <svg key="i" {...iconProps}>
      <path d="M4 21V4h10v17M14 9h6v12M2 21h20M7 8h4M7 12h4M7 16h4" />
    </svg>,
    "Check companies, their ultimate beneficial owners and signatories."
  ],
  [
    <svg key="i" {...iconProps}>
      <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M7 12h10" />
    </svg>,
    "Screen against sanctions and PEP lists and adverse media."
  ],
  [
    <svg key="i" {...iconProps}>
      <path d="M9 6h12M9 12h12M9 18h12M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17" />
    </svg>,
    "Assign risk ratings, run CDD and EDD, and record reviewer decisions."
  ],
  [
    <svg key="i" {...iconProps}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 10h6M9 14h6" />
    </svg>,
    "Verify suppliers, with review queues and renewal reminders."
  ],
  [
    <svg key="i" {...iconProps}>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 12h7M9 16h5" />
    </svg>,
    "Keep audit trails and PDF summaries, and track goAML records."
  ]
];

/* ---------- Sections ---------- */

const card = "flex flex-col gap-[18px] rounded-[20px] bg-[#F8F8FC] p-[30px]";
const cardTitle = cn("m-0 text-[22px] font-medium tracking-[-0.8px]", ink);
const strong = cn("text-base font-medium tracking-[-0.48px]", ink);

function PriceCard({ title, price, annual, size, lead, items, action }: { title: string; price: Price; annual: boolean; size: string; lead: string; items: string[]; action: ReactNode }) {
  return (
    <div className={card}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className={cardTitle}>{title}</h3>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className={cn("text-[44px] font-medium leading-[1.1] tracking-[-2px]", ink)}>{annual ? price.yearly : price.monthly}</span>
          <span className={cn("text-base tracking-[-0.48px]", muted)}>{annual ? "AED / year" : "AED / month"}</span>
        </div>
        <span className={cn("text-[15px] tracking-[-0.45px]", muted)}>{annual ? "Billed yearly, 2 months free" : `or ${price.yearly} AED a year`}</span>
      </div>
      <span className={strong}>{size}</span>
      <div className="h-px bg-[#E6E6F0]" />
      <span className={strong}>{lead}</span>
      <ul className={cn("m-0 flex list-disc flex-col gap-2 ps-[18px] text-base leading-[1.45] tracking-[-0.48px]", muted)}>
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <div className="mt-auto flex pt-2">{action}</div>
    </div>
  );
}

function AmlCard() {
  return (
    <div className={card}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className={cardTitle}>AML screening</h3>
        <SoonBadge />
      </div>
      <span className={cn("text-base tracking-[-0.48px]", muted)}>Name screening credits. Credits are valid for 1 year and are used with a KYB Core subscription.</span>
      <div className="flex flex-col">
        {AML_PACKS.map(([name, price, credits]) => (
          <div key={name} className="flex items-center justify-between gap-3 border-t border-[#E6E6F0] py-3.5">
            <div className="flex flex-col">
              <span className={cn("text-base font-medium", ink)}>{name}</span>
              <span className={cn("text-base", muted)}>{price}</span>
            </div>
            <span className={cn("text-base", muted)}>{credits}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex pt-2">
        <a href={NOTIFY_URL} className={cn(btnSoft, "w-full")}>
          Notify me
        </a>
      </div>
    </div>
  );
}

function Plans() {
  const [annual, setAnnual] = useState(false);
  return (
    <Section id="plans" className="scroll-mt-6 pt-10">
      <div className="flex flex-col gap-7">
        <Heading title="Choose your plan" text={<Lead>KYS and KYC on a monthly subscription, with AML name screening as a separate credit module. All prices are in AED.</Lead>} />
        <BillingToggle annual={annual} onChange={setAnnual} />
      </div>
      <div className="grid items-stretch gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
        <PriceCard
          title="KYB Core"
          price={CORE}
          annual={annual}
          size="Non-AML. KYS and KYC."
          lead="Includes"
          items={["1,000 records", "5 GB storage", "3 users"]}
          action={
            <a href={BUY_URL} className={cn(btnDark, "w-full")}>
              Buy in My DocFlow <Chevron />
            </a>
          }
        />
        <PriceCard
          title="Add-on"
          price={ADDON}
          annual={annual}
          size="For KYB Core (non-AML)"
          lead="Adds"
          items={["1,500 records", "5 GB storage", "2 users"]}
          action={
            <a href={ADDON_URL} className={cn(btnSoft, "w-full")}>
              Add in My DocFlow
            </a>
          }
        />
        <AmlCard />
      </div>
      <p className={cn("m-0 text-center text-base tracking-[-0.48px]", muted)}>
        KYB Core (non-AML) is also included in the DocFlow Suite Apex plan.{" "}
        <a href="/suite#plans" className="font-medium">
          See Suite prices
        </a>
      </p>
    </Section>
  );
}

function Features() {
  return (
    <Section>
      <Heading title="What you can do in DocFlow KYB" text={<Lead>One My DocFlow account gives you access to the entire catalogue.</Lead>} />
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))]">
        {FEATURES.map(([icon, text]) => (
          <div key={text} className="flex min-h-[230px] flex-col justify-between gap-10 rounded-[20px] bg-[#F8F8FC] p-[30px]">
            {icon}
            <p className="m-0 text-xl font-medium leading-[1.4] tracking-[-0.8px] text-[#3D3D3D]">{text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function KybLanding() {
  return (
    <LandingRoot>
      <Hero badge="Coming next week" title="DocFlow KYB plans and prices" text="Onboard customers and suppliers, check who stands behind them, screen for risk and keep the records for an audit." />
      <Plans />
      <NumberedSection title="If you do not renew" lead="What happens to your access and data when a subscription is not renewed." items={RENEWAL} />
      <Features />
      <Faq items={FAQ} />
      <Cta text="Choose your plan in My DocFlow, or talk to our team about which product fits your business." href={BUY_URL} />
    </LandingRoot>
  );
}
