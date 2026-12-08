"use client";

import { useState } from "react";
import { ArrowRight, Check, Copy, Gift, Heart, Mail, Megaphone, MessageCircle, Send, Star, ThumbsUp, UserPlus, Users } from "lucide-react";
import { cn } from "@docflow/ui";
import { DashboardShell } from "./dashboard-shell";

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
    <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden>
      <path d={BRAND_ICONS[name]} />
    </svg>
  );
}

const SHARE_LINKS = [
  { id: "email", label: "Email", icon: <Mail className="size-5" aria-hidden />, href: `mailto:?subject=${encodeURIComponent("Try DocFlow")}&body=${encoded.text}%0A${encoded.link}` },
  { id: "whatsapp", label: "WhatsApp", icon: <MessageCircle className="size-5" aria-hidden />, href: `https://wa.me/?text=${encoded.text}%20${encoded.link}` },
  { id: "linkedin", label: "LinkedIn", icon: <BrandIcon name="linkedin" />, href: `https://www.linkedin.com/sharing/share-offsite/?url=${encoded.link}` },
  { id: "x", label: "X", icon: <BrandIcon name="x" />, href: `https://twitter.com/intent/tweet?text=${encoded.text}&url=${encoded.link}` },
  { id: "facebook", label: "Facebook", icon: <BrandIcon name="facebook" />, href: `https://www.facebook.com/sharer/sharer.php?u=${encoded.link}` },
] as const;

const STEPS = [
  { icon: <Send className="size-5" aria-hidden />, title: "Share your link", text: "Send your personal link to friends and business contacts." },
  { icon: <UserPlus className="size-5" aria-hidden />, title: "They join DocFlow", text: "Your friend signs up and subscribes to a DocFlow product." },
  { icon: <Gift className="size-5" aria-hidden />, title: "You get rewarded", text: "Your reward shows up in Cashback & Rewards." },
] as const;

/** Decorative hero art: a phone with floating reactions, drawn with the DocFlow palette. */
function Illustration() {
  const chip = "absolute grid place-items-center rounded-2xl bg-white shadow-card";
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[22rem]">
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
        <Heart className="size-5 fill-current" />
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
  const [copied, setCopied] = useState(false);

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
    <DashboardShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="grid items-center gap-8 px-6 py-10 sm:px-10 lg:grid-cols-2 lg:gap-12 lg:py-12">
            <div className="order-2 lg:order-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
                <Gift className="size-3.5" aria-hidden /> Referral program
              </span>
              <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Love DocFlow? <span className="text-primary">Refer a friend.</span>
              </h1>
              <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                Share your personal link. When a friend subscribes, you get rewarded.
              </p>

              <div className="mt-8 rounded-2xl border border-border bg-muted/40 p-5 sm:p-6">
                <label htmlFor="referral-link" className="text-sm font-medium">
                  Your referral link
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="referral-link"
                    readOnly
                    value={REFERRAL_LINK}
                    onFocus={(e) => e.currentTarget.select()}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-input bg-white px-4 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={copy}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-gradient px-5 text-[15px] font-medium text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
                <p className="mt-2 min-h-4 text-xs text-success" role="status">
                  {copied ? "Link and message copied to your clipboard." : ""}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  <span className="text-sm text-muted-foreground">Or share on</span>
                  <div className="flex flex-wrap gap-2">
                    {SHARE_LINKS.map((s) => (
                      <a
                        key={s.id}
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Share on ${s.label}`}
                        title={s.label}
                        className="grid size-10 place-items-center rounded-full border border-border bg-white text-muted-foreground outline-none transition hover:border-primary hover:bg-accent hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {s.icon}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <Illustration />
            </div>
          </div>
        </section>

        <section aria-labelledby="how-it-works" className="rounded-2xl border border-border bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="how-it-works" className="text-lg font-semibold">How it works</h2>
            <a
              href="https://docflow.ae"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              Program details <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-xl border border-border p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-accent text-primary">{step.icon}</span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {i + 1}</span>
                </div>
                <h3 className="mt-4 text-[15px] font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </DashboardShell>
  );
}
