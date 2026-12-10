"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { Button, cn } from "@docflow/ui";
import { fetchProducts, type PublicProduct } from "@/lib/products";
import { useAuth } from "./auth-provider";

/** The customer dashboard (Core Store). */
const DASHBOARD_URL = process.env.NEXT_PUBLIC_STORE_URL ?? "http://localhost:3003";

const pill =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-info-border bg-background px-4 py-1.5 text-sm font-medium text-info";

/**
 * The pill above the hero title. Signed in: a shortcut to the dashboard. Signed out: sign in / create account,
 * which is what "one account" in the title invites. Until Keycloak has answered, a plain label of the same size,
 * so the hero does not jump or show the wrong action.
 */
function HeroAction() {
  const { ready, signedIn, signIn } = useAuth();
  const action = cn(pill, "group shadow-sm transition hover:border-primary hover:bg-[#f4efff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2");
  const arrow = <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />;

  if (!ready) return <span className={pill}>The DocFlow platform</span>;
  if (signedIn)
    return (
      <a href={DASHBOARD_URL} className={action}>
        Go to dashboard {arrow}
      </a>
    );
  return (
    <button type="button" onClick={signIn} className={action}>
      Sign in or create an account {arrow}
    </button>
  );
}

type State = { status: "loading" } | { status: "error" } | { status: "ready"; products: PublicProduct[] };

/**
 * Products that do not use the DocFlow account yet: the customer registers on the product's own site (its appUrl).
 * Move this to the product data in Core (for example a `separateSignup` flag) when more products need it.
 */
const SEPARATE_SIGNUP = new Set(["einvoice"]);

/** Products with a landing page on this website: the card opens it instead of the product's appUrl. */
const LANDING_PAGES: Record<string, string> = { suite: "/suite", kyb: "/kyb", workspace: "/workspace" };

function ProductCard({ product }: { product: PublicProduct }) {
  const live = product.status === "active";
  const separate = SEPARATE_SIGNUP.has(product.code);

  const body = (
    <>
      {product.iconUrl ? (
        // The logo already contains the product name, so it is shown on its own at full width.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={product.iconUrl} alt="" className="h-8 w-auto max-w-full shrink-0 object-contain object-left rtl:object-right" />
      ) : (
        <div className="flex h-12 shrink-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#c4aef5] to-[#5b3bc2] text-lg font-semibold text-white">
            {product.name.replace(/^docflow\s+/i, "").charAt(0).toUpperCase()}
          </span>
        </div>
      )}

      <div className="mt-4 min-h-0">
        <h3 className={cn("line-clamp-1 text-xl font-normal leading-snug text-foreground", product.iconUrl && "sr-only")}>{product.name}</h3>
        <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{product.tagline}</p>
      </div>

      <div className="mt-auto pt-6 text-sm font-medium uppercase tracking-wide">
        {live ? (
          separate ? (
            <>
              <span className="mb-2 block text-xs font-normal normal-case tracking-normal text-muted-foreground">Separate registration</span>
              <span className="inline-flex items-center gap-1 text-primary">
                Register for e-Invoicing
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden="true" />
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-primary">
              Explore Product
              <ChevronRight className="size-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" aria-hidden="true" />
            </span>
          )
        ) : (
          <span className="text-placeholder">Coming soon</span>
        )}
      </div>
    </>
  );

  const cell = "group flex h-[270px] flex-col p-7 transition-colors";
  return (
    <li className="border-b border-e border-border">
      {live ? (
        <a href={LANDING_PAGES[product.code] ?? product.appUrl} className={cn(cell, "bg-muted/60 outline-none hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring")}>
          {body}
        </a>
      ) : (
        <div className={cn(cell, "bg-muted/60")}>{body}</div>
      )}
    </li>
  );
}

/** Connected grid: cells share borders. The negative margins hide the outer-edge borders inside the rounded, clipped frame. */
function Grid({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-background shadow-card">
      <ul className="-mb-px -me-px grid sm:grid-cols-2 lg:grid-cols-4">{children}</ul>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div aria-hidden="true">
      <Grid>
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="h-[270px] animate-pulse border-b border-e border-border bg-muted" />
        ))}
      </Grid>
    </div>
  );
}

export function AllProducts() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: "loading" });
    fetchProducts(ctrl.signal)
      .then(products => setState({ status: "ready", products }))
      .catch(() => {
        if (!ctrl.signal.aborted) setState({ status: "error" });
      });
    return () => ctrl.abort();
  }, [attempt]);

  const visible = state.status === "ready" ? state.products : [];

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-[#f4efff] via-[#faf8ff] to-background px-4 pb-14 pt-16 text-center sm:px-6 sm:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute -top-32 left-1/2 size-[520px] -translate-x-1/2 rounded-full bg-[#8765d7]/15 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <HeroAction />
          <h1 className="mt-5 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">Every product, one account</h1>
          <p className="mt-4 text-lg text-muted-foreground">Pick the tools your business needs. Sign in once and switch between them anytime.</p>
        </div>
      </section>

      <section aria-label="Products" className="relative mx-auto -mt-[35px] max-w-[1280px] px-4 pb-12 sm:px-6">
        {state.status === "loading" && <SkeletonGrid />}

        {state.status === "error" && (
          <div role="alert" className="grid place-items-center gap-3 rounded-3xl border border-border bg-muted px-6 py-16 text-center">
            <p className="text-muted-foreground">We couldn&apos;t load the products right now.</p>
            <Button type="button" onClick={() => setAttempt(a => a + 1)}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" &&
          (visible.length === 0 ? (
            <p className="rounded-3xl border border-border bg-muted px-6 py-16 text-center text-muted-foreground">No products available yet.</p>
          ) : (
            <Grid>
              {visible.map(p => (
                <ProductCard key={p.code} product={p} />
              ))}
            </Grid>
          ))}
      </section>
    </>
  );
}
