"use client";

import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@docflow/ui";
import { PRODUCTS, productInCart, useCart } from "@/lib/cart";
import { useSelectedOrg } from "@/lib/orgs";
import { DashboardShell } from "../dashboard-shell";
import { btnPrimary, CheckList, InfoStrip, Pill, ProductMark } from "./ui";

/** My Products: one entry point. Open product goes to the plans or overview, or the pre-order for Workspace. */
export function ProductsCatalog() {
  const cart = useCart();
  const org = useSelectedOrg();

  return (
    <DashboardShell>
      <div>
        <h1 className="m-0 text-2xl font-medium sm:text-3xl">My Products</h1>
        <p className="m-0 mt-1 text-sm text-muted-foreground">One account. All your business solutions, for {org}.</p>
      </div>

      <InfoStrip icon={<ShieldCheck />} tone="violet">
        <strong className="font-medium">Open product</strong> goes straight into a product your organization subscribes to, with no extra sign-up or sign-in. Otherwise it opens the product’s plans and prices. A pre-order opens its order details. Each product keeps its own data.
      </InfoStrip>

      <div className="grid gap-5 lg:grid-cols-2">
        {PRODUCTS.map((p) => {
          const inCart = productInCart(cart, p.id);
          return (
            <article key={p.id} className={cn("flex flex-col rounded-2xl border bg-white p-5", inCart ? "border-primary" : "border-border")}>
              <div className="flex items-start gap-3">
                <ProductMark letter={p.letter} />
                <div className="min-w-0 flex-1">
                  <h2 className="m-0 text-lg font-medium">{p.name}</h2>
                  <p className="m-0 text-xs text-muted-foreground">{p.from}</p>
                </div>
                {inCart ? <Pill tone="success">In cart</Pill> : <Pill tone={p.idleStatus === "Pre-order available" ? "violet" : "muted"}>{p.idleStatus}</Pill>}
              </div>
              <p className="m-0 mt-4 text-sm text-muted-foreground">{p.description}</p>
              <CheckList items={p.features} className="mb-5 mt-3" />
              <Link href={p.href} className={cn(btnPrimary, "mt-auto h-11 w-full")}>
                Open product <ArrowRight className="size-4" aria-hidden />
              </Link>
              <p className="m-0 mt-2 text-center text-xs text-muted-foreground">{inCart ? "In your cart. Opens your selection" : p.hint}</p>
            </article>
          );
        })}
      </div>
    </DashboardShell>
  );
}
