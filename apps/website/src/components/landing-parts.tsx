"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@docflow/ui";
import glassBackground from "@/assets/iframe.avif";

/**
 * Building blocks shared by the product landing pages (Suite, KYB).
 * Colours, sizes and spacing follow the "Plans and pricing" designs exactly.
 */

export const STORE_URL = process.env.NEXT_PUBLIC_STORE_URL ?? "http://localhost:3003";

export const ink = "text-[#271F36]";
export const muted = "text-[#66677D]";
const pillBtn =
  "inline-flex items-center justify-center gap-2.5 rounded-full px-[30px] py-[13px] text-base font-medium tracking-[-0.3px] no-underline outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#8765D7] focus-visible:ring-offset-2";
export const btnDark = cn(pillBtn, "bg-[#271F36] text-white hover:text-white");
export const btnSoft = cn(pillBtn, "bg-[#EBEBFF] text-[#271F36] hover:text-[#271F36]");

/** The fluted-glass picture behind the hero and the closing banner. */
export function GlassBackground({ priority }: { priority?: boolean }) {
  return <Image src={glassBackground} alt="" aria-hidden="true" fill priority={priority} sizes="100vw" placeholder="blur" className="pointer-events-none object-cover object-center" />;
}

export function Chevron() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function SoonBadge({ children = "Coming soon" }: { children?: ReactNode }) {
  return <span className="whitespace-nowrap rounded-full bg-[rgba(175,255,84,0.35)] px-3 py-[3px] font-['Fira_Mono',monospace] text-[13px] text-[#2F7A00]">{children}</span>;
}

export function Section({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("bg-white px-6 pb-[100px] pt-5", className)}>
      <div className="mx-auto flex max-w-[1100px] flex-col gap-12">{children}</div>
    </section>
  );
}

export function Heading({ title, text, align = "center" }: { title: string; text?: ReactNode; align?: "center" | "start" }) {
  const center = align === "center";
  return (
    <div className={cn("flex flex-col", center ? "gap-3 text-center" : "gap-3.5 text-start")}>
      <h2 className={cn("m-0 text-[32px] font-medium leading-[1.3] tracking-[-2px] sm:text-[40px]", ink)}>{title}</h2>
      {text}
    </div>
  );
}

export function Lead({ children, center = true, className }: { children: ReactNode; center?: boolean; className?: string }) {
  return <p className={cn("m-0 text-lg leading-normal tracking-[-0.54px]", muted, center ? "mx-auto max-w-[640px]" : "max-w-[440px]", className)}>{children}</p>;
}

export function Hero({ badge, title, text, storeUrl = STORE_URL }: { badge: string; title: string; text: string; storeUrl?: string }) {
  return (
    <section className="relative overflow-hidden bg-[#E3E2FF]">
      <GlassBackground priority />
      {/* Soft white fade at the bottom so the hero runs into the white plans section. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-white" />
      <div className="relative mx-auto flex max-w-[1000px] flex-col items-center gap-6 px-6 pb-[110px] pt-[72px] text-center">
        <SoonBadge>{badge}</SoonBadge>
        <h1 className={cn("m-0 text-[40px] font-medium leading-[1.2] tracking-[-2px] sm:text-[64px] sm:tracking-[-3px]", ink)}>{title}</h1>
        <p className="m-0 max-w-[620px] text-lg leading-normal tracking-[-0.54px] text-[#58596B]">{text}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <a href="#plans" className={btnDark}>
            See plans <Chevron />
          </a>
          <a href={storeUrl} className={btnSoft}>
            Go to My DocFlow
          </a>
        </div>
      </div>
    </section>
  );
}

export function BillingToggle({ annual, onChange }: { annual: boolean; onChange: (annual: boolean) => void }) {
  const option = (active: boolean) =>
    cn("min-h-11 cursor-pointer rounded-full border-0 px-6 py-2.5 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#8765D7]", active ? "bg-[#271F36] text-white" : "bg-transparent text-[#271F36]");
  return (
    <div role="group" aria-label="Billing period" className="inline-flex gap-1 self-center rounded-full bg-[#F8F8FC] p-1">
      <button type="button" aria-pressed={!annual} onClick={() => onChange(false)} className={option(!annual)}>
        Monthly
      </button>
      <button type="button" aria-pressed={annual} onClick={() => onChange(true)} className={option(annual)}>
        Annually, 2 months free
      </button>
    </div>
  );
}

/** A heading on the left and a numbered list on the right ("Which plan is right for you?", "If you do not renew"). */
export function NumberedSection({ title, lead, items }: { title: string; lead: string; items: [title: string, text: string][] }) {
  return (
    <Section>
      <div className="flex flex-wrap items-start gap-x-20 gap-y-10">
        <div className="flex flex-[1_1_340px] flex-col gap-3.5">
          <Heading align="start" title={title} />
          <Lead center={false} className="max-w-[420px]">
            {lead}
          </Lead>
        </div>
        <ol className="m-0 flex min-w-0 flex-[1.4_1_480px] list-none flex-col p-0">
          {items.map(([itemTitle, text], i) => (
            <li key={itemTitle} className="flex gap-6 border-t border-[#E6E6F0] py-[26px]">
              <span aria-hidden="true" className="w-12 flex-none text-[30px] font-medium leading-none tracking-[-1.2px] text-[#8765D7]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="flex flex-auto flex-col gap-1.5">
                <span className={cn("text-lg font-medium tracking-[-0.54px]", ink)}>{itemTitle}</span>
                <span className={cn("text-base leading-normal tracking-[-0.48px]", muted)}>{text}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}

export function Faq({ items }: { items: [question: string, answer: string][] }) {
  return (
    <section className="bg-white px-6 py-[100px]">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-12">
        <Heading title="Frequently Asked Questions" />
        <div className="landing-faq mx-auto flex w-full max-w-[1020px] flex-col gap-3">
          {items.map(([q, a], i) => (
            <details key={q} open={i === 0} className="group rounded-[15px] bg-[#F8F8FC] px-[25px]">
              <summary className={cn("flex items-center justify-between gap-4 py-[22px] text-lg font-medium tracking-[-0.54px] outline-none focus-visible:underline", ink)}>
                {q}
                <span aria-hidden="true" className={cn("text-2xl font-light leading-none transition-transform group-open:rotate-45", muted)}>
                  +
                </span>
              </summary>
              <p className={cn("m-0 pb-[22px] text-base leading-normal tracking-[-0.48px]", muted)}>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta({ text, href }: { text: string; href: string }) {
  return (
    <section className="bg-[#F8F8FC] px-6 pb-10 pt-20">
      <div className="relative mx-auto flex max-w-[1100px] flex-col items-center gap-[18px] overflow-hidden rounded-[20px] bg-[#DCDBFF] px-8 py-[90px] text-center">
        <GlassBackground />
        <h2 className={cn("relative m-0 text-[34px] font-medium leading-[1.2] tracking-[-2px] sm:text-[50px]", ink)}>Start compliant. Grow with DocFlow.</h2>
        <p className="relative m-0 max-w-[564px] text-lg leading-normal tracking-[-0.54px] text-[#58596B]">{text}</p>
        <div className="relative mt-2.5">
          <a href={href} className={btnDark}>
            Go to My DocFlow <Chevron />
          </a>
        </div>
      </div>
    </section>
  );
}

/** Wraps a landing page in the design's font and base text style. */
export function LandingRoot({ children }: { children: ReactNode }) {
  return <div className="font-[Poppins,system-ui,sans-serif] text-base leading-normal text-[#271F36]">{children}</div>;
}
