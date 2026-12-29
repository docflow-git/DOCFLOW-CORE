import Image from "next/image";
import { cn } from "@docflow/ui";
import docflowLogo from "@/assets/docflow-cloud-consulting.png";
import { btnDark, Chevron, Heading, ink, LandingRoot, Lead, muted } from "./landing-parts";

/**
 * Partner page for Comfi (invoice discounting), opened from "View more" on the partners card of the home page.
 * DocFlow only introduces the customer: Comfi assesses, funds and handles the application on its own site.
 * Copy rule (from Comfi): never call it financing, loans, credit, factoring or selling invoices. Customers receive funds against their invoices.
 * The site's own Navbar and Footer wrap it (see app/partners/comfi/page.tsx).
 */

/** DocFlow partner landing page on Comfi; the UTM tags credit visits to DocFlow. */
const COMFI_URL = "https://comfi.ai/landing/docflow?utm_source=recLV2xKeewo3MzoM_partner&utm_medium=website";

const STEPS: [title: string, text: string][] = [
  ["Apply with Comfi", "Share your company documents with Comfi so it can assess your business and confirm the terms available to you."],
  ["Submit an unpaid invoice", "After onboarding, send Comfi the unpaid invoices you want to receive funds against. Comfi confirms the amount, fees and repayment schedule before you proceed."],
  ["Repay on the agreed dates", "Your customer continues to pay you directly. You repay Comfi according to the schedule you accept."],
];

const CRITERIA = [
  "UAE-registered business selling to other businesses",
  "Active UAE trade licence",
  "Trading for more than one year",
  "Average monthly revenue of AED 300,000 or more",
  "Eligible unpaid invoices for business customers",
];

const DOCUMENTS = ["Trade licence", "Memorandum of Association", "Last six months of business bank statements", "Emirates ID of the authorised signatory"];

const FAQ: [question: string, answer: string][] = [
  [
    "How long does it take?",
    "With the right documents, Comfi usually confirms your limit within 1 working day. Once an invoice is approved, funds typically reach your account within 1 working day.",
  ],
  ["Do I need collateral?", "No collateral is needed."],
  ["Does my customer pay Comfi?", "No. With invoice discounting, your customer continues to pay your business. You repay Comfi separately."],
  ["What does it cost?", "Comfi quotes a service charge for your business. Confirm the full cost, any applicable VAT and the repayment dates with Comfi before accepting an offer."],
  ["Does DocFlow approve or fund applications?", "No. DocFlow introduces you to Comfi. Comfi assesses eligibility, provides the funds and manages repayments."],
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

/** Navbar logo on this page: DocFlow Cloud Consulting, with Comfi. "with Comfi" is hidden on phones so Sign in / Sign up fit; the hero names Comfi right below. */
export function ComfiCobrand() {
  return (
    <span className="flex items-center gap-3">
      <Image src={docflowLogo} alt="DocFlow Cloud Consulting, powered by cranera" className="h-8 w-auto mix-blend-multiply sm:h-9" priority />
      <span aria-hidden className="hidden h-6 w-px bg-[#E4DFF5] sm:block" />
      <span className={cn("hidden items-center gap-1.5 text-sm sm:flex", muted)}>
        with <ComfiLogo className="h-4" />
      </span>
    </span>
  );
}

function ExternalCta({ children = "Get started with Comfi" }: { children?: string }) {
  return (
    <a href={COMFI_URL} target="_blank" rel="noopener noreferrer" className={btnDark}>
      {children} <Chevron />
      <span className="sr-only"> (opens Comfi in a new tab)</span>
    </a>
  );
}

/**
 * Decorative hero visual: a DocFlow e-invoice with Comfi's early payout card on top of it.
 * Everything is sized in container units (cqw) so the whole picture scales like an image at any width.
 * Copy follows Comfi's rules: funds "within 1 working day", never financing / loans / 24 hours.
 */
function InvoiceIllustration() {
  const label = "text-[1.45cqw] text-[#727386]";
  const value = "m-0 mt-[0.6cqw] text-[2.3cqw] font-medium tracking-[-0.03em] text-[#14121f]";
  return (
    <div aria-hidden className="@container">
      <div className="relative aspect-[2205/1680] overflow-hidden rounded-[6cqw] bg-gradient-to-b from-[#F7F6FB] to-[#C3C1F1]">
        {/* Both cards, scaled up together around their centre to fill more of the panel. */}
        <div className="absolute inset-0 origin-[49.4%_50%] scale-[1.12]">
          {/* DocFlow e-invoice (behind) */}
          <div className="absolute left-[10%] top-[16.4%] w-[50%] rounded-[3cqw] bg-white px-[2.3cqw] pb-[1.6cqw] pt-[2.4cqw] leading-[1.25] shadow-[0_2cqw_5cqw_-2cqw_rgba(107,85,214,.25)]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-[1cqw] text-[2.7cqw] tracking-[-0.02em] text-[#271F36]">
                <span className="block size-[3.8cqw] rounded-full bg-gradient-to-br from-[#8b7cf6] via-[#9a6fe0] to-[#e0a3ec]" />
                <span>
                  Doc<span className="font-semibold">Flow</span>
                </span>
              </span>
              <span className="flex items-center gap-[0.7cqw] rounded-full bg-[#F4F2FD] px-[1.6cqw] py-[1cqw] text-[1.45cqw] text-[#7B5FD8]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[1.8cqw]">
                  <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
                </svg>
                MoF accredited | Peppol
              </span>
            </div>
            <div className="mt-[3.6cqw] border-b border-[#F1F0F7] px-[1.1cqw] pb-[1.8cqw]">
              <span className={label}>E-Invoice</span>
              <p className={cn(value, "font-semibold")}>#INV-2026-084</p>
            </div>
            <div className="border-b border-[#F1F0F7] px-[1.4cqw] py-[1.4cqw]">
              <span className={label}>Issued To</span>
              <span className="mt-[0.8cqw] block h-[1.9cqw] w-[44%] bg-[#F5F4FA]" />
            </div>
            <div className="border-b border-[#F1F0F7] px-[1.1cqw] py-[1.4cqw]">
              <span className={label}>Total Amount</span>
              <p className={value}>AED 85,000.00</p>
            </div>
            <div className="px-[1.1cqw] py-[1.4cqw]">
              <span className={label}>Due In</span>
              <p className={value}>60 Days</p>
            </div>
          </div>

          {/* Comfi early payout (in front) */}
          <div className="absolute left-[38.9%] top-[37.7%] w-[49.8%] rounded-[3cqw] bg-[#EFEDF8] p-[0.7cqw] leading-[1.25] shadow-[0_3cqw_6cqw_-3cqw_rgba(70,50,170,.35)]">
            <div className="flex items-center justify-between px-[2.2cqw] pb-[2.6cqw] pt-[2.4cqw]">
              <span className="text-[2.3cqw] font-medium tracking-[-0.02em] text-[#271F36]">Early Payout via Comfi</span>
              <ComfiLogo className="h-[2.7cqw]" />
            </div>
            <div className="rounded-[2.5cqw] bg-white px-[2.1cqw] pb-[2.3cqw] pt-[2.6cqw]">
              <div className="flex items-start justify-between border-b border-[#EEEDF4] pb-[2.4cqw]">
                <div className="pt-[0.6cqw]">
                  <p className="m-0 text-[2.35cqw] font-semibold tracking-[-0.02em] text-[#14121f]">AED 76,500.00</p>
                  <p className="m-0 mt-[0.8cqw] text-[1.45cqw] text-[#727386]">(90% Advanced)</p>
                </div>
                <svg viewBox="0 0 140 68" className="w-[14cqw]" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="comfi-hero-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#1FB07E" stopOpacity=".16" />
                      <stop offset="1" stopColor="#1FB07E" stopOpacity=".04" />
                    </linearGradient>
                  </defs>
                  <path d="M0 29C12 35 22 28 34 18S58 -2 72 8 88 26 104 21 126 10 140 6V68H0Z" fill="url(#comfi-hero-fill)" />
                  <path d="M0 29C12 35 22 28 34 18S58 -2 72 8 88 26 104 21 126 10 140 6" fill="none" stroke="#1FB07E" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
              <span className="mt-[2.2cqw] inline-flex items-center gap-[0.9cqw] rounded-full bg-[#EAF7F1] px-[1.6cqw] py-[1cqw] text-[1.45cqw] font-medium text-[#14A672]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="size-[1.7cqw]">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Funded within 1 working day
              </span>
              <div className="mt-[2.4cqw] flex items-center justify-between text-[1.45cqw] text-[#727386]">
                <span>Fund Transfer to Emirates NBD</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-[2cqw]">
                  <path d="M4 12h16M14 6l6 6-6 6" />
                </svg>
              </div>
            </div>
          </div>
        </div>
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
              Invoice discounting <span aria-hidden>·</span> In partnership with <ComfiLogo className="h-3.5 translate-y-px" />
            </p>
            <h1 className={cn("m-0 mt-5 text-[40px] font-semibold leading-[1.08] tracking-[-2px] sm:text-[60px]", ink)}>Get paid before your invoice is due.</h1>
            <Lead center={false} className="mt-6 max-w-[520px]">
              Unlock working capital from your outstanding invoices with Comfi, without asking your customers to pay sooner.
            </Lead>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ExternalCta />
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
            <p className={cn("m-0 mt-6 text-sm", muted)}>
              Bank statements must be the original PDFs downloaded from your bank. Scans, photos and screenshots are not accepted.
            </p>
            <p className={cn("m-0 mt-3 text-sm", muted)}>You&apos;ll upload these documents securely on Comfi&apos;s website.</p>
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
            <h2 className={cn("m-0 text-[28px] font-medium leading-tight tracking-[-1.2px] sm:text-[34px]", ink)}>Get paid upfront on your invoices</h2>
            <p className={cn("m-0 mt-3", muted)}>Visit Comfi to check the available terms and start your application. Comfi reviews your business and confirms whether you qualify.</p>
          </div>
          <ExternalCta />
        </div>
        <p className={cn("mx-auto mt-6 max-w-[1232px] text-sm", muted)}>
          Funding is subject to Comfi&apos;s assessment and approval. DocFlow does not provide funding or make funding decisions.
        </p>
      </section>
    </LandingRoot>
  );
}
