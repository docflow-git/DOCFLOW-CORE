"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@docflow/ui";
import { productInCart, useCart } from "@/lib/cart";
import { fromPrice, useCatalogue } from "@/lib/catalogue";
import { fetchPublicProducts } from "@/lib/account";
import { metaFor } from "@/lib/products";
import { useCurrentOrg, useSelectedOrg } from "@/lib/orgs";
import { DashboardShell } from "../dashboard-shell";
import { btnOutline, btnPrimary, CheckList, InfoStrip, Pill, ProductMark } from "./ui";

/** My Products: every product Core publishes, with its live "from" price. A product with no public plan says so: no price is invented. */
export function ProductsCatalog() {
  const cart = useCart();
  const org = useSelectedOrg();
  const current = useCurrentOrg();
  const { status, catalogue, error, reload } = useCatalogue();
  const held = new Map((current?.products ?? []).map((p) => [p.code, p.status]));
  const appUrls = useProductAppUrls();

  return (
    <DashboardShell>
      <div>
        <h1 className="m-0 text-2xl font-medium sm:text-3xl">My Products</h1>
        <p className="m-0 mt-1 text-sm text-muted-foreground">One account. All your business solutions{org ? `, for ${org}` : ""}.</p>
      </div>

      <InfoStrip icon={<ShieldCheck />} tone="violet">
        <strong className="font-medium">Open product</strong> shows the plans DocFlow publishes today, with their prices. Each product keeps its own data.
      </InfoStrip>

      {status === "loading" && !catalogue && <p role="status" aria-busy="true" className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">Loading products…</p>}
      {status === "error" && !catalogue && (
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-8 text-center text-sm">
          <p className="m-0 font-medium text-destructive">We could not load the products.</p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">{error}</p>
          <button type="button" onClick={reload} className={cn(btnOutline, "mt-3")}>Try again</button>
        </div>
      )}
      {catalogue && catalogue.products.length === 0 && <p className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">No products are published yet.</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        {catalogue?.products.map((p) => {
          const meta = metaFor(p.code);
          const inCart = productInCart(cart, p.code);
          const price = fromPrice(p);
          const status = held.get(p.code);
          // Bought (active or in trial) and the product has its own app: open the product itself, not its plans.
          const appUrl = status === "active" || status === "trialing" ? appUrls.get(p.code) : undefined;
          return (
            <article key={p.code} className={cn("flex flex-col rounded-2xl border bg-white p-5", inCart ? "border-primary" : "border-border")}>
              <div className="flex items-start gap-3">
                <ProductMark letter={meta.letter} />
                <div className="min-w-0 flex-1">
                  <h2 className="m-0 text-lg font-medium">{p.name}</h2>
                  <p className="m-0 text-xs text-muted-foreground">{price ? `${price} · prices exclude VAT` : "Not on sale yet"}</p>
                </div>
                {inCart ? <Pill tone="success">In cart</Pill> : status && status !== "none" ? <Pill tone="info">{status}</Pill> : <Pill>{p.onSale ? "Not subscribed" : "Not on sale"}</Pill>}
              </div>
              {meta.blurb && <p className="m-0 mt-4 text-sm text-muted-foreground">{meta.blurb}</p>}
              {meta.features.length > 0 && <CheckList items={meta.features} className="mb-5 mt-3" />}
              {p.code === "suite" && !p.onSale && (
                <p className="m-0 mb-4 rounded-xl bg-muted/60 px-3 py-2 text-sm text-muted-foreground">Suite plans, including HR and Inventory modules, will be updated.</p>
              )}
              {appUrl ? (
                <a href={appUrl} className={cn(btnPrimary, "mt-auto h-11 w-full")}>
                  Go to {p.name} <ArrowRight className="size-4" aria-hidden />
                </a>
              ) : (
                <Link href={meta.href} className={cn(btnPrimary, "mt-auto h-11 w-full")}>
                  Open product <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
            </article>
          );
        })}
      </div>
    </DashboardShell>
  );
}

/** Each product's own app address (Core's products table), by code. Only web addresses; empty until loaded or if the request fails. */
function useProductAppUrls(): Map<string, string> {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    let alive = true;
    fetchPublicProducts()
      .then((ps) => { if (alive) setUrls(new Map(ps.filter((p) => /^https?:\/\//i.test(p.appUrl)).map((p) => [p.code, p.appUrl]))); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return urls;
}
