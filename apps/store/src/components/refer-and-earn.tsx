"use client";

import { useState } from "react";
import { Check, Copy, Gift, Heart, Mail, Megaphone, MessageCircle, Star, ThumbsUp, Users } from "lucide-react";
import { cn } from "@docflow/ui";
import { DocFlowLogo } from "./docflow-logo";
import { StoreFooter } from "./store-footer";
import { StoreNavbar } from "./store-navbar";

/* UI only: a sample link. A real one needs a referral code per customer from Core. */
const REFERRAL_LINK = "https://docflow.ae/r/SAMPLE";
const MESSAGE = "My entire business runs on DocFlow. Try it out!";
const encoded = { link: encodeURIComponent(REFERRAL_LINK), text: encodeURIComponent(MESSAGE) };

const BRAND_ICONS = {
  facebook: "M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12Z",
  x: "M18.9 2h3.3l-7.2 8.3L23.5 22h-6.6l-5.2-6.8L5.8 22H2.5l7.7-8.8L2 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.8L7.8 3.9H5.8L17.7 20Z",
  linkedin: "M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3ZM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1Zm1.8 13.1H3.6V9h3.5v11.5Z",
} as const;

function BrandIcon({ name }: { name: keyof typeof BRAND_ICONS }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6 fill-current" aria-hidden>
      <path d={BRAND_ICONS[name]} />
    </svg>
  );
}

const CHANNELS = [
  { id: "copy", label: "Copy link", icon: <Copy className="size-6" aria-hidden /> },
  { id: "email", label: "Email", icon: <Mail className="size-6" aria-hidden />, href: `mailto:?subject=${encodeURIComponent("Try DocFlow")}&body=${encoded.text}%0A${encoded.link}`, cta: "Open email" },
  { id: "facebook", label: "Facebook", icon: <BrandIcon name="facebook" />, href: `https://www.facebook.com/sharer/sharer.php?u=${encoded.link}`, cta: "Share on Facebook" },
  { id: "x", label: "X", icon: <BrandIcon name="x" />, href: `https://twitter.com/intent/tweet?text=${encoded.text}&url=${encoded.link}`, cta: "Share on X" },
  { id: "linkedin", label: "LinkedIn", icon: <BrandIcon name="linkedin" />, href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded.link}`, cta: "Share on LinkedIn" },
  { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle className="size-6" aria-hidden />, href: `https://wa.me/?text=${encoded.text}%20${encoded.link}`, cta: "Share on WhatsApp" },
] as const;

/** Decorative hero art: a phone with floating reactions, drawn with the DocFlow palette. */
function Illustration() {
  const chip = "absolute grid place-items-center rounded-2xl bg-white shadow-card";
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-md">
      <div className="absolute inset-4 rounded-[44%_56%_52%_48%/50%_46%_54%_50%] bg-gradient-to-br from-[#e4d9ff] to-[#f3e8ff]" />
      <div className="absolute -left-2 top-1/3 size-24 rounded-full bg-[#c4aef5]/50 blur-xl" />
      <div className="absolute inset-x-[30%] inset-y-[12%] rounded-[2rem] border-[6px] border-brand bg-white shadow-card">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-brand/20" />
        <div className="mx-auto mt-6 grid size-20 place-items-center rounded-full bg-brand-gradient text-white">
          <Megaphone className="size-9" strokeWidth={1.5} />
        </div>
        <div className="mx-5 mt-6 space-y-2">
          <div className="h-2 rounded-full bg-accent" />
          <div className="h-2 w-2/3 rounded-full bg-accent" />
          <div className="h-2 w-4/5 rounded-full bg-accent" />
        </div>
        <div className="mx-5 mt-6 h-8 rounded-full bg-brand-gradient" />
      </div>
      <span className={cn(chip, "left-[8%] top-[18%] size-14 text-[#f59e0b]")}>
        <Star className="size-7 fill-current" />
      </span>
      <span className={cn(chip, "right-[6%] top-[10%] size-14 text-primary")}>
        <ThumbsUp className="size-7" />
      </span>
      <span className={cn(chip, "right-[4%] top-[52%] size-12 text-[#e11d48]")}>
        <Heart className="size-6 fill-current" />
      </span>
      <span className={cn(chip, "bottom-[12%] left-[6%] size-14 text-success")}>
        <Gift className="size-7" />
      </span>
      <span className={cn(chip, "bottom-[8%] right-[22%] size-12 text-brand")}>
        <Users className="size-6" />
      </span>
    </div>
  );
}

export function ReferAndEarn() {
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]["id"]>("copy");
  const [copied, setCopied] = useState(false);
  const active = CHANNELS.find((c) => c.id === channel)!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${MESSAGE} ${REFERRAL_LINK}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is visible and selectable in the box */
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <StoreNavbar logo={<DocFlowLogo />} />
      <div className="flex-1 bg-[radial-gradient(ellipse_at_top,#ede5ff_0%,#faf8ff_55%,transparent_100%)]">
        <main className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16 lg:py-20">
          <Illustration />

          <div>
            <h1 className="text-center text-3xl font-light leading-tight tracking-tight sm:text-4xl lg:text-left">
              Love using DocFlow and want to <span className="font-medium text-primary">refer it to a friend?</span>
            </h1>

            <section aria-label="Share your referral link" className="mt-10 overflow-hidden rounded-3xl border border-border bg-white shadow-card">
              <div role="tablist" aria-label="How to share" className="grid grid-cols-6 border-b border-border bg-muted">
                {CHANNELS.map((c) => (
                  <button
                    key={c.id}
                    role="tab"
                    aria-selected={channel === c.id}
                    aria-label={c.label}
                    title={c.label}
                    onClick={() => setChannel(c.id)}
                    className={cn(
                      "grid h-16 place-items-center outline-none transition focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      channel === c.id ? "bg-brand-gradient text-white" : "text-muted-foreground hover:bg-accent hover:text-primary"
                    )}
                  >
                    {c.icon}
                  </button>
                ))}
              </div>

              <div role="tabpanel" className="p-6 sm:p-8">
                <h2 className="border-b border-border pb-3 text-[17px] font-medium">
                  {channel === "copy" ? "Copy, Share and Refer Now" : `Share by ${active.label}`}
                </h2>
                <p className="mt-5 text-[15px]">{MESSAGE}</p>

                {channel === "copy" ? (
                  <div className="mt-5 flex overflow-hidden rounded-xl border border-input">
                    <input
                      readOnly
                      value={REFERRAL_LINK}
                      aria-label="Your referral link"
                      onFocus={(e) => e.currentTarget.select()}
                      className="min-w-0 flex-1 bg-muted px-4 py-3 text-[15px] text-muted-foreground outline-none"
                    />
                    <button
                      type="button"
                      onClick={copy}
                      className="inline-flex shrink-0 items-center gap-2 bg-brand-gradient px-5 text-[15px] font-medium text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                      {copied ? "Copied" : "Copy & Share"}
                    </button>
                  </div>
                ) : (
                  <a
                    href={"href" in active ? active.href : undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-gradient px-6 text-[15px] font-medium text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {"cta" in active ? active.cta : ""}
                  </a>
                )}
                <p className="mt-3 text-xs text-muted-foreground" role="status">
                  {copied ? "Link copied to your clipboard." : ""}
                </p>
              </div>
            </section>

            <p className="mt-6 text-center text-sm leading-8 text-muted-foreground lg:text-left">
              For more detailed information on the customer referral program, please{" "}
              <a href="https://docflow.ae" className="mx-1 inline-block whitespace-nowrap rounded-lg bg-brand-gradient px-3 py-1 font-medium leading-normal text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                Check Here
              </a>
              .
            </p>
          </div>
        </main>
      </div>
      <StoreFooter />
    </div>
  );
}
