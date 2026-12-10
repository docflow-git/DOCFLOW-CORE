"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ALL_PRODUCTS_URL, fetchMe, OPEN_TO_NON_OWNERS } from "@/lib/account";
import { initAuth } from "@/lib/keycloak";

type Gate = "loading" | "ready" | "error";

/**
 * Renders children only once the visitor is signed in (redirects to Keycloak otherwise).
 * My Dashboard is for organisation owners only: a signed-in user who owns no organisation (GET /v1/me isOwner = false) is
 * sent to the website's All products page instead of seeing an error. /organisations/new stays open to them, so they can
 * create their first organisation.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const open = OPEN_TO_NON_OWNERS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const [gate, setGate] = useState<Gate>("loading");
  const ownerVerified = useRef(false);

  useEffect(() => {
    let alive = true;
    // Moving from an open page (e.g. /organisations/new) to a dashboard page: check ownership before showing it.
    if (!open && !ownerVerified.current) setGate("loading");
    initAuth()
      .then(async (ok) => {
        if (!ok || !alive) return;
        if (open) return setGate("ready");
        const me = await fetchMe();
        if (!alive) return;
        if (me.isOwner) {
          ownerVerified.current = true;
          setGate("ready");
        }
        else window.location.replace(ALL_PRODUCTS_URL);
      })
      .catch(() => alive && setGate("error"));
    return () => {
      alive = false;
    };
  }, [open]);

  // Sign-in (Keycloak) or GET /v1/me never answering used to leave a blank page: say so after a while instead.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (gate !== "loading") return setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 15000);
    return () => window.clearTimeout(t);
  }, [gate]);

  if (gate === "error" || slow) {
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md space-y-2 text-center text-sm text-muted-foreground">
        <p className="m-0 font-medium text-foreground">We could not load your account.</p>
        <p className="m-0">Sign-in or the DocFlow API is not answering. Check that Keycloak and the API are running, then refresh the page.</p>
      </div>
    );
  }
  if (gate !== "ready") {
    return <p role="status" className="mx-auto mt-24 text-center text-sm text-muted-foreground">Loading your account…</p>;
  }
  return <>{children}</>;
}
