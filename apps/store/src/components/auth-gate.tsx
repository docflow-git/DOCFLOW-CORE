"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ALL_PRODUCTS_URL, OPEN_TO_NON_OWNERS } from "@/lib/account";
import { captureInviteToken, INVITE_PATH } from "@/lib/invite-token";
import { initAuth } from "@/lib/keycloak";
import { loadOrganisations } from "@/lib/orgs";

type Gate = "loading" | "ready" | "error";

/**
 * Renders children only once the visitor may see the page.
 *  - /invite/accept: open without sign-in (the invitation is shown first). Its #token is moved to sessionStorage and removed
 *    from the address bar BEFORE Keycloak starts, so it never ends up in a redirect_uri or any other URL.
 *  - /organisations/new: any signed-in user (to create their first organisation).
 *  - everything else: signed in AND a member (owner, admin or member) of at least one organisation; anyone else is sent to the
 *    website's All products page. Which pages a role sees is the sidebar's job; the API enforces it either way.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const invite = pathname === INVITE_PATH;
  const open = invite || OPEN_TO_NON_OWNERS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const [gate, setGate] = useState<Gate>("loading");
  const memberVerified = useRef(false);

  useEffect(() => {
    let alive = true;
    if (invite) captureInviteToken(); // first, before anything talks to Keycloak
    // Moving from an open page (e.g. /organisations/new) to a dashboard page: check membership before showing it.
    if (!open && !memberVerified.current) setGate("loading");
    initAuth({ checkOnly: invite })
      .then(async (ok) => {
        if (!alive) return;
        if (open) return setGate("ready");
        if (!ok) return;
        const orgs = await loadOrganisations();
        if (!alive) return;
        if (orgs.length > 0) {
          memberVerified.current = true;
          setGate("ready");
        } else window.location.replace(ALL_PRODUCTS_URL);
      })
      .catch(() => alive && setGate("error"));
    return () => {
      alive = false;
    };
  }, [open, invite]);

  // Sign-in (Keycloak) or the API never answering used to leave a blank page: say so after a while instead.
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
