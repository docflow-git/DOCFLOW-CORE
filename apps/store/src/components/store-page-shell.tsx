import type { ReactNode } from "react";
import { Home } from "lucide-react";
import { DocFlowLogo } from "./docflow-logo";
import { StoreFooter } from "./store-footer";
import { StoreNavbar } from "./store-navbar";

/** Navbar, breadcrumb and footer around the store's account pages (Billing Details, Transaction History). */
export function StorePageShell({ crumb, children }: { crumb: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <StoreNavbar logo={<DocFlowLogo />} />
      <div className="flex-1">
        <main className="mx-auto max-w-[1280px] px-4 pb-20 pt-8 sm:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Home className="size-4" aria-hidden />
            <span aria-hidden>/</span>
            <span className="text-foreground">{crumb}</span>
          </nav>
          {children}
        </main>
      </div>
      <StoreFooter />
    </div>
  );
}
