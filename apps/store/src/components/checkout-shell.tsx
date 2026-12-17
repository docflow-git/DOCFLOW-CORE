"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { fetchPublicProducts } from "@/lib/account";
import kybLogo from "@/assets/kyb.png";
import workspaceLogo from "@/assets/workspace.png";
import { CheckoutSteps } from "./checkout-steps";
import { StoreFooter } from "./store-footer";
import { StoreNavbar } from "./store-navbar";

function renderLogo(service: string): ReactNode {
  switch (service) {
    case "kyb":
      return <Image src={kybLogo} alt="DocFlow KYB" className="h-8 w-auto" priority />;
    case "workspace":
      return <Image src={workspaceLogo} alt="DocFlow Workspace" className="h-8 w-auto" priority />;
    default:
      return <span className="text-lg font-semibold uppercase">{service}</span>;
  }
}

/**
 * The product's name and own app (Core's products table), for "Back to KYB" and "Go to DocFlow KYB": people arrive here from the
 * product, through Keycloak sign-in, so the browser's previous page is Keycloak, not the product. undefined until known, or when
 * the app address is not a web address.
 */
export function useProductApp(service: string): { name: string; appUrl: string } | undefined {
  const [app, setApp] = useState<{ name: string; appUrl: string }>();
  useEffect(() => {
    let alive = true;
    fetchPublicProducts()
      .then((ps) => {
        const p = ps.find((x) => x.code === service);
        if (alive && p && /^https?:\/\//i.test(p.appUrl)) setApp({ name: p.name, appUrl: p.appUrl });
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [service]);
  return app;
}

/** Navbar + step bar + footer around every checkout step. `current`: 0 Plan, 1 Payment. */
export function CheckoutShell({ service, current, children }: { service: string; current: number; children: ReactNode }) {
  const appUrl = useProductApp(service)?.appUrl;
  return (
    <div className="flex min-h-screen flex-col">
      <StoreNavbar logo={renderLogo(service)} />
      <CheckoutSteps current={current} backLabel={current === 0 ? `Back to ${service.toUpperCase()}` : "Back"} backHref={current === 0 ? appUrl : undefined} />
      <div className="flex-1 bg-[radial-gradient(ellipse_at_top,#ede5ff_0%,transparent_60%)]">
        <main className="mx-auto max-w-7xl px-4 pb-20 pt-14 sm:px-8">{children}</main>
      </div>
      <StoreFooter />
    </div>
  );
}
