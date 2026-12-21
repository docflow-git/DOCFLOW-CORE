"use client";

import { AlertCircle, RotateCw } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import logo from "@/assets/My_DocFlow_CC_Cranera_Logo.png";
import { OPEN_TO_NON_OWNERS } from "@/lib/account";
import { captureInviteToken, INVITE_PATH } from "@/lib/invite-token";
import { initAuth } from "@/lib/keycloak";
import { loadOrganisations } from "@/lib/orgs";

type Gate = "loading" | "ready" | "error";

/** Where a signed-in user with no organisation goes: registering their company. */
const CREATE_ORG_PATH = "/organisations/new";

/**
 * Renders children only once the visitor may see the page.
 *  - /invite/accept: open without sign-in (the invitation is shown first). Its #token is moved to sessionStorage and removed
 *    from the address bar BEFORE Keycloak starts, so it never ends up in a redirect_uri or any other URL.
 *  - /organisations/new: any signed-in user (to create their first organisation).
 *  - everything else: signed in AND a member (owner, admin or member) of at least one organisation. A signed-in user with no
 *    organisation yet is sent to /organisations/new to register their company. Which pages a role sees is the sidebar's job;
 *    the API enforces it either way.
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
        } else window.location.replace(CREATE_ORG_PATH);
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
      <FullScreen>
        <div role="alert" className="flex max-w-sm flex-col items-center text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertCircle className="size-6" aria-hidden />
          </span>
          <p className="m-0 mt-4 text-base font-semibold text-foreground">We could not load your account</p>
          <p className="m-0 mt-1.5 text-sm text-muted-foreground">Sign-in or the DocFlow API is not answering. Check that Keycloak and the API are running, then try again.</p>
          <button type="button" onClick={() => window.location.reload()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110">
            <RotateCw className="size-4" aria-hidden /> Try again
          </button>
        </div>
      </FullScreen>
    );
  }
  if (gate !== "ready") {
    return (
      <FullScreen>
        <div role="status" className="flex flex-col items-center">
          <span className="relative block size-12" aria-hidden>
            <span className="absolute inset-0 rounded-full border-4 border-[#ede5ff]" />
            <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-[#5b3bc2] border-r-[#8765d7]" />
          </span>
          <p className="m-0 mt-5 text-sm font-medium text-muted-foreground">Loading your account…</p>
        </div>
      </FullScreen>
    );
  }
  return <>{children}</>;
}

/** White full-page backdrop with the logo on top and the content in the middle (loading and error states). */
function FullScreen({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-10 bg-white px-6">
      <Image src={logo} alt="My DocFlow" priority className="h-11 w-auto" />
      {children}
    </div>
  );
}
