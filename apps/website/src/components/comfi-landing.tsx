import Image from "next/image";
import { cn } from "@docflow/ui";
import docflowLogo from "@/assets/docflow-cloud-consulting.png";
import { btnDark, btnSoft, Chevron, Heading, ink, LandingRoot, Lead, muted } from "./landing-parts";

/**
 * Partner page for Comfi (invoice financing), opened from "View more" on the partners card of the home page.
 * DocFlow only introduces the customer: Comfi assesses, funds and handles the application on its own site.
 * The site's own Navbar and Footer wrap it (see app/partners/comfi/page.tsx).
 */

/** DocFlow partner landing page on Comfi; the UTM tags credit visits to DocFlow. */
const COMFI_URL = "https://comfi.ai/landing/docflow?utm_source=recLV2xKeewo3MzoM_partner&utm_medium=website";

const STEPS: [title: string, text: string][] = [
  ["Apply with Comfi", "Share your company documents with Comfi so it can assess your business and confirm the terms available to you."],
  ["Submit an unpaid invoice", "After onboarding, send Comfi the unpaid invoices you want to finance. Comfi confirms the amount, fees and repayment schedule before you proceed."],
  ["Repay on the agreed dates", "Your customer continues to pay you directly. You repay Comfi according to the schedule you accept."],
];

const CRITERIA = [
  "UAE-registered business selling to other businesses",
  "Trading for more than one year",
  "Monthly revenue above AED 300,000",
  "Eligible unpaid invoices for business customers",
];

const DOCUMENTS = ["Trade licence", "Memorandum of Association", "Last six months of business bank statements", "Emirates ID of the authorised signatory"];

const FAQ: [question: string, answer: string][] = [
  ["Does my customer pay Comfi?", "No. With invoice discounting, your customer continues to pay your business. You repay Comfi separately."],
  ["What does it cost?", "Comfi quotes a service charge for your business. Confirm the full cost, any applicable VAT and the repayment dates with Comfi before accepting an offer."],
  ["Does DocFlow approve or fund applications?", "No. DocFlow introduces you to Comfi. Comfi assesses eligibility, provides financing and manages repayments."],
];

function ComfiLogo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Comfi"
      className={cn("inline-block bg-[#1b1530]", className)}
      style={{
        aspectRatio: 135 / 32,
        maskImage: "url(/logos/comfi.svg)",
        WebkitMaskImage: "url(/logos/comfi.svg)",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskSize: "contain",
        WebkitMaskSize: "contain",
      }}
    />
  );
}

/** Navbar logo on this page: DocFlow Cloud Consulting, with Comfi. */
export function ComfiCobrand() {
  return (
    <span className="flex items-center gap-3">
      <Image src={docflowLogo} alt="DocFlow Cloud Consulting, powered by cranera" className="h-9 w-auto mix-blend-multiply" priority />
      <span aria-hidden className="h-6 w-px bg-[#E4DFF5]" />
      <span className={cn("flex items-center gap-1.5 text-sm", muted)}>
        with <ComfiLogo className="h-4" />
      </span>
    </span>
  );
}

function ExternalCta({ children = "View financing options" }: { children?: string }) {
  return (
    <a href={COMFI_URL} target="_blank" rel="noopener noreferrer" className={btnDark}>
      {children} <Chevron />
      <span className="sr-only"> (opens Comfi in a new tab)</span>
    </a>
  );
}

/** Illustration only: an invoice waiting for payment. */
function InvoiceIllustration() {
  return (
    <div aria-hidden className="rounded-[24px] bg-[#F3F0FD] p-5 sm:p-6">
      <div className="flex items-center justify-between text-sm text-[#8062d6]">
        <span>Invoice discounting with Comfi</span>
        <ComfiLogo className="h-4" />
      </div>
      <div className="mt-4 rounded-[18px] bg-white p-5 shadow-[0_20px_40px_-24px_rgba(107,85,214,.45)]">
        <div className="flex items-center justify-between text-sm">
          <span className={cn("flex items-center gap-2 font-medium", ink)}>
            <span className="h-4 w-2.5 rounded-sm border-2 border-[#8b7cf6]" /> Invoice
          </span>
          <span className={cn("text-xs", muted)}>Illustration</span>
        </div>
        <p className={cn("m-0 mt-6 text-sm", muted)}>Issued to your customer</p>
        <p className={cn("m-0 mt-1 text-2xl font-medium tracking-[-0.8px]", ink)}>Payment pending</p>
        <div className="mt-5 space-y-2.5">
          <div className="h-2 w-full rounded-full bg-[#EEEBF8]" />
          <div className="h-2 w-5/6 rounded-full bg-[#EEEBF8]" />
          <div className="h-2 w-2/3 rounded-full bg-[#EEEBF8]" />
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-[#EEEBF8] pt-4 text-sm">
          <span className={muted}>Business invoice</span>
          <span className="rounded-full border border-[#c9b9f5] px-3 py-0.5 text-xs font-medium text-[#6b55d6]">Unpaid</span>
        </div>
      </div>
      <div className="mt-5 flex items-start gap-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b55d6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        <p className="m-0 text-sm">
          <span className={cn("font-medium", ink)}>Access funds before the due date</span>
          <span className={cn("block", muted)}>Subject to Comfi&apos;s assessment and approval</span>
        </p>
      </div>
    </div>
  );
}

export function ComfiLanding() {
  return (
    <LandingRoot>
      {/* Hero */}
      <section className="bg-white px-4 sm:px-6 pb-20 pt-16 sm:pt-24">
        <div className="mx-auto grid max-w-[1232px] items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="m-0 flex flex-wrap items-center gap-2 text-sm font-medium text-[#8062d6]">
              Invoice financing <span aria-hidden>·</span> In partnership with <ComfiLogo className="h-3.5 translate-y-px" />
            </p>
            <h1 className={cn("m-0 mt-5 text-[40px] font-semibold leading-[1.08] tracking-[-2px] sm:text-[60px]", ink)}>Get paid before your invoice is due.</h1>
            <Lead center={false} className="mt-6 max-w-[520px]">
              Use eligible unpaid invoices to access working capital with Comfi, without asking your customers to pay sooner.
            </Lead>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ExternalCta />
              <a href="#eligibility" className={btnSoft}>
                Check eligibility
              </a>
            </div>
            <p className={cn("m-0 mt-4 text-sm", muted)}>Applications are handled directly by Comfi.</p>
          </div>
          <InvoiceIllustration />
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-24 border-t border-[#ECEAF5] bg-white px-4 sm:px-6 py-[90px]">
        <div className="mx-auto flex max-w-[1232px] flex-col gap-12">
          <div>
            <p className="m-0 mb-3 text-sm font-medium text-[#8062d6]">How it works</p>
            <Heading align="start" title="From invoice to funding" />
          </div>
          <ol className="m-0 grid list-none gap-8 p-0 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t-2 border-[#DCD3F7] pt-6">
                <span className="text-sm font-medium text-[#8062d6]">Step {i + 1}</span>
                <h3 className={cn("m-0 mt-2 text-xl font-medium tracking-[-0.6px]", ink)}>{title}</h3>
                <p className={cn("m-0 mt-3 leading-relaxed", muted)}>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Who can apply */}
      <section id="eligibility" className="scroll-mt-24 bg-[#F8F6FE] px-4 sm:px-6 py-[90px]">
        <div className="mx-auto grid max-w-[1232px] gap-10 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <Heading align="start" title="Who can apply?" text={<Lead center={false}>Comfi&apos;s initial criteria include:</Lead>} />
            <ul className="m-0 mt-8 list-none p-0">
              {CRITERIA.map((c) => (
                <li key={c} className={cn("flex gap-3 border-b border-[#E4DFF5] py-4 text-[17px]", ink)}>
                  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8b7cf6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {c}
                </li>
              ))}
            </ul>
            <p className={cn("m-0 mt-5 text-sm", muted)}>
              Meeting these criteria does not guarantee approval. Comfi also reviews credit history, payment history and individual invoices.
            </p>
          </div>
          <div className="self-start rounded-[24px] border border-[#E4DFF5] bg-white p-7">
            <h3 className={cn("m-0 text-xl font-medium tracking-[-0.6px]", ink)}>Have these documents ready</h3>
            <ul className="m-0 mt-5 list-none space-y-4 p-0">
              {DOCUMENTS.map((d) => (
                <li key={d} className={cn("flex gap-3", muted)}>
                  <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8b7cf6]" />
                  {d}
                </li>
              ))}
            </ul>
            <p className={cn("m-0 mt-6 text-sm", muted)}>You&apos;ll upload these documents securely on Comfi&apos;s website.</p>
          </div>
        </div>
      </section>

      {/* Good to know */}
      <section id="faqs" className="scroll-mt-24 bg-white px-4 sm:px-6 py-[90px]">
        <div className="mx-auto grid max-w-[1232px] gap-10 lg:grid-cols-[1fr_1.4fr]">
          <Heading align="start" title="Good to know" text={<Lead center={false}>A few practical details before you apply.</Lead>} />
          <div className="landing-faq flex flex-col gap-3">
            {FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group rounded-[15px] bg-[#F8F8FC] px-[25px]">
                <summary className={cn("flex items-center justify-between gap-4 py-[22px] text-lg font-medium tracking-[-0.54px] outline-none focus-visible:underline", ink)}>
                  {q}
                  <span aria-hidden="true" className={cn("text-2xl font-light leading-none transition-transform group-open:rotate-45", muted)}>
                    +
                  </span>
                </summary>
                <p className={cn("m-0 pb-[22px] leading-normal", muted)}>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing banner */}
      <section className="bg-white px-4 sm:px-6 pb-20">
        <div className="mx-auto flex max-w-[1232px] flex-wrap items-center justify-between gap-8 rounded-[24px] bg-[#F1EDFD] px-8 py-12 sm:px-12">
          <div className="max-w-[560px]">
            <h2 className={cn("m-0 text-[28px] font-medium leading-tight tracking-[-1.2px] sm:text-[34px]", ink)}>Explore financing for your invoices</h2>
            <p className={cn("m-0 mt-3", muted)}>Visit Comfi to check the available terms and start your application. Comfi reviews your business and confirms whether you qualify.</p>
          </div>
          <ExternalCta />
        </div>
      </section>
    </LandingRoot>
  );
}
