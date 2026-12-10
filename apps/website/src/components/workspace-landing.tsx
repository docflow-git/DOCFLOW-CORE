import type { ReactNode } from "react";
import { cn } from "@docflow/ui";
import { btnDark, btnSoft, Chevron, Cta, Faq, GlassBackground, Heading, LandingRoot, Lead, muted, ink, Section, SoonBadge, STORE_URL } from "./landing-parts";

/**
 * Public landing page for DocFlow Workspace (CRM): plan and price.
 * Built from the design "Workspace · Pricing" (Workspace.dc.html); colours, sizes and spacing follow it exactly.
 * The site's own Navbar and Footer wrap it (see app/workspace/page.tsx). Pre-ordering continues in My DocFlow (the store).
 */

const PREORDER_URL = `${STORE_URL}/products/workspace`;

const icon = { "aria-hidden": true, width: 34, height: 34, viewBox: "0 0 24 24", fill: "none", stroke: "#8765D7", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const FEATURES: [icon: ReactNode, text: string][] = [
  [
    <svg key="crm" {...icon}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.6 3 5.2" />
    </svg>,
    "Manage leads, deals, contacts and companies in the CRM."
  ],
  [
    <svg key="estimates" {...icon}>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 12h7M9 16h5" />
    </svg>,
    "Prepare and send estimates."
  ],
  [
    <svg key="payments" {...icon}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 10h19M6.5 15h4" />
    </svg>,
    "Collect online payments as part of your sales process."
  ],
  [
    <svg key="automation" {...icon}>
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </svg>,
    "Set rules and triggers for routine sales tasks."
  ],
  [
    <svg key="contact" {...icon}>
      <path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />
    </svg>,
    "Talk to customers from one contact center."
  ],
  [
    <svg key="insights" {...icon}>
      <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
    </svg>,
    "Use marketing tools and sales insights."
  ]
];

const OTHER_PRODUCTS: { name: string; text: string; price: string; link: string; href: string; icon: ReactNode }[] = [
  {
    name: "DocFlow Suite",
    text: "Accounting, UAE VAT and operations in one platform.",
    price: "From 79 AED / month",
    link: "See Suite prices",
    href: "/suite",
    icon: (
      <svg {...icon}>
        <path d="M4 4.5A1.5 1.5 0 015.5 3H20v15H5.5A1.5 1.5 0 004 19.5z" />
        <path d="M4 19.5A1.5 1.5 0 005.5 21H20" />
      </svg>
    )
  },
  {
    name: "DocFlow KYB",
    text: "KYC, KYS and AML software for UAE businesses.",
    price: "From 42 AED + VAT / month",
    link: "See KYB prices",
    href: "/kyb",
    icon: (
      <svg {...icon}>
        <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      </svg>
    )
  }
];

const FAQ: [question: string, answer: string][] = [
  ["How much does DocFlow Workspace cost?", "DocFlow Workspace has one plan at 600 AED + VAT a month. It covers leads, opportunities and campaigns."],
  ["Can I use DocFlow Workspace without the other products?", "Yes. Each DocFlow product works on its own. You can add others to your My DocFlow account when you need them."],
  ["How do I subscribe?", "Log in to My DocFlow and pre-order. Nothing to pay until activation, expected January 2027."],
  ["When can I start using DocFlow Workspace?", "The public launch is planned for January 2027. Create your My DocFlow account to get early access."]
];

/** Same as the shared Hero, but the design's anchor is "#plan" with "See the plan" (one plan only). */
function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#E3E2FF]">
      <GlassBackground priority />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-white" />
      <div className="relative mx-auto flex max-w-[900px] flex-col items-center gap-6 px-6 pb-[110px] pt-[72px] text-center">
        <SoonBadge>Coming January 2027</SoonBadge>
        <h1 className={cn("m-0 text-[40px] font-medium leading-[1.2] tracking-[-2px] sm:text-[64px] sm:tracking-[-3px]", ink)}>DocFlow Workspace plans and prices</h1>
        <p className="m-0 max-w-[620px] text-lg leading-normal tracking-[-0.54px] text-[#58596B]">
          CRM and sales software for UAE businesses. Keep leads, deals and customer activity together, and send estimates from the same place.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <a href="#plan" className={btnDark}>
            See the plan <Chevron />
          </a>
          <a href={STORE_URL} className={btnSoft}>
            Go to My DocFlow
          </a>
        </div>
      </div>
    </section>
  );
}

function Plan() {
  return (
    <section id="plan" className="scroll-mt-6 bg-white px-6 pb-[100px] pt-10">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-12">
        <div className="flex flex-wrap items-center gap-x-20 gap-y-10">
          <div className="flex flex-[1_1_340px] flex-col gap-3.5">
            <Heading align="start" title="One plan for your sales team" />
            <Lead center={false}>DocFlow Workspace has one plan. It covers leads, opportunities and campaigns, and is priced separately from other DocFlow products.</Lead>
          </div>
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-[18px] rounded-[20px] bg-[#F8F8FC] p-[30px]">
            <div className="flex items-center justify-between gap-2">
              <h3 className={cn("m-0 text-[22px] font-medium tracking-[-0.8px]", ink)}>CRM workspace</h3>
              <SoonBadge />
            </div>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className={cn("text-[44px] font-medium leading-[1.1] tracking-[-2px]", ink)}>600 + VAT</span>
              <span className={cn("text-base tracking-[-0.48px]", muted)}>AED / month</span>
            </div>
            <div className="h-px bg-[#E6E6F0]" />
            <span className={cn("text-base font-medium tracking-[-0.48px]", ink)}>Includes</span>
            <ul className={cn("m-0 flex list-disc flex-col gap-2 ps-[18px] text-base leading-[1.45] tracking-[-0.48px]", muted)}>
              <li>Leads</li>
              <li>Opportunities</li>
              <li>Campaigns</li>
            </ul>
            <div className="flex pt-2">
              <a href={PREORDER_URL} className={cn(btnSoft, "w-full")}>
                Pre-order
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  return (
    <Section>
      <Heading title="What you can do in DocFlow Workspace" text={<Lead>One My DocFlow account gives you access to the entire catalogue.</Lead>} />
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))]">
        {FEATURES.map(([svg, text]) => (
          <div key={text} className="flex min-h-[230px] flex-col justify-between gap-10 rounded-[20px] bg-[#F8F8FC] p-[30px]">
            {svg}
            <p className="m-0 text-xl font-medium leading-[1.4] tracking-[-0.8px] text-[#3D3D3D]">{text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function OtherProducts() {
  return (
    <Section>
      <Heading title="Use it with other DocFlow products" text={<Lead>Each DocFlow product works on its own. You can add others to your My DocFlow account when you need them.</Lead>} />
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))]">
        {OTHER_PRODUCTS.map(p => (
          <a
            key={p.name}
            href={p.href}
            className={cn("flex min-h-[230px] flex-col gap-3.5 rounded-[20px] bg-[#F8F8FC] p-[30px] no-underline outline-none transition-colors hover:bg-[#F1F0FF] focus-visible:ring-2 focus-visible:ring-[#8765D7]", ink, "hover:text-[#271F36]")}
          >
            {p.icon}
            <h3 className="m-0 mt-3.5 text-[22px] font-medium tracking-[-0.8px]">{p.name}</h3>
            <span className={cn("text-base tracking-[-0.48px]", muted)}>{p.text}</span>
            <span className="text-base tracking-[-0.48px]">{p.price}</span>
            <span className="mt-auto text-base font-medium text-[#8765D7]">{p.link}</span>
          </a>
        ))}
      </div>
    </Section>
  );
}

export function WorkspaceLanding() {
  return (
    <LandingRoot>
      <Hero />
      <Plan />
      <Features />
      <OtherProducts />
      <Faq items={FAQ} />
      <Cta text="Pre-order in My DocFlow with nothing to pay until activation, or talk to our team about which product fits your business." href={PREORDER_URL} />
    </LandingRoot>
  );
}
