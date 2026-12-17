"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/lib/account";
import { clearInviteToken, INVITE_PATH, readInviteToken } from "@/lib/invite-token";
import { getKeycloak } from "@/lib/keycloak";
import { acceptInvitation, lookupInvitation, memberErrorMessage, type InvitationPreview } from "@/lib/members";
import { selectOrg } from "@/lib/orgs";

type View =
  | { kind: "loading" }
  | { kind: "gone"; reason: "invalid" | "expired" | "revoked" | "accepted" }
  | { kind: "ready"; invite: InvitationPreview }
  | { kind: "joining"; invite: InvitationPreview };

/** The parts of keycloak-js this page uses (a stand-in in tests). */
export interface AuthLike {
  authenticated?: boolean;
  tokenParsed?: { email?: string; email_verified?: boolean };
  login(o: { redirectUri: string; loginHint?: string }): unknown;
  register(o: { redirectUri: string; loginHint?: string }): unknown;
  logout(o: { redirectUri: string }): unknown;
}

interface Props {
  /** For tests; the real ones by default. */
  auth?: AuthLike;
  lookup?: typeof lookupInvitation;
  accept?: typeof acceptInvitation;
  /** Where to go once joined: the product the invitation came from (My DocFlow for old invitations without one). */
  goTo?: (path: string) => void;
}

const GONE_TEXT = {
  invalid: { title: "This invitation link is not valid", text: "The link is incomplete or was replaced by a newer one. Ask the person who invited you to send it again." },
  expired: { title: "This invitation has expired", text: "Ask the person who invited you to send a new invitation." },
  revoked: { title: "This invitation was cancelled", text: "Ask the person who invited you, or the organisation's owner, if you should still have access." },
  accepted: { title: "This invitation was already used", text: "If it was you, the organisation is already in My DocFlow." },
} as const;

const gone410 = (code?: string) =>
  code === "INVITATION_EXPIRED" ? "expired" : code === "INVITATION_REVOKED" ? "revoked" : code === "INVITATION_ACCEPTED" ? "accepted" : null;

const button = "inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-medium";

/**
 * /invite/accept. The token was moved from the link's #fragment to sessionStorage by AuthGate before Keycloak started; this page
 * only reads it from there and sends it in request bodies. Shows the invitation (public lookup), then asks the person to sign in
 * or register with the invited email, and accepts it. On success the token is removed and the person is sent to the product the
 * invitation came from (its app URL from Core's products table), or to My DocFlow when it has none.
 */
export function AcceptInvite({ auth, lookup = lookupInvitation, accept = acceptInvitation, goTo = (p) => window.location.assign(p) }: Props) {
  const kc: AuthLike = auth ?? (getKeycloak() as unknown as AuthLike);
  const [view, setView] = useState<View>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const token = readInviteToken();
  const here = typeof window === "undefined" ? INVITE_PATH : `${window.location.origin}${INVITE_PATH}`;

  useEffect(() => {
    if (!token) return setView({ kind: "gone", reason: "invalid" });
    let alive = true;
    lookup(token)
      .then((invite) => {
        if (!alive) return;
        if (invite.status !== "pending") {
          if (invite.status === "accepted") clearInviteToken();
          return setView({ kind: "gone", reason: invite.status });
        }
        setView({ kind: "ready", invite });
      })
      .catch((e) => alive && (e instanceof ApiError && e.status === 404 ? setView({ kind: "gone", reason: "invalid" }) : setError(memberErrorMessage(e))));
    return () => { alive = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async (invite: InvitationPreview) => {
    if (!token) return;
    setError(null);
    setView({ kind: "joining", invite });
    try {
      const joined = await accept(token);
      clearInviteToken();
      selectOrg(joined.organisation); // My DocFlow opens this organisation next time
      goTo(joined.product && /^https?:\/\//i.test(joined.product.appUrl) ? joined.product.appUrl : "/");
    } catch (e) {
      const reason = e instanceof ApiError ? gone410(e.code) : null;
      if (reason) {
        if (reason === "accepted") clearInviteToken();
        return setView({ kind: "gone", reason });
      }
      setView({ kind: "ready", invite });
      setError(
        e instanceof ApiError && e.code === "EMAIL_NOT_VERIFIED" ? "Verify your email address first: use the code we emailed you when you signed in, then try again."
          : e instanceof ApiError && e.code === "INVITATION_EMAIL_MISMATCH" ? `This invitation is for ${invite.email}. Sign in with that address.`
          : memberErrorMessage(e),
      );
    }
  };

  let content: React.ReactNode;
  if (view.kind === "loading") {
    content = error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : <p role="status" className="m-0 text-sm text-muted-foreground">Loading your invitation…</p>;
  } else if (view.kind === "gone") {
    const t = GONE_TEXT[view.reason];
    content = (
      <div className="space-y-3" data-state={view.reason}>
        <h1 className="m-0 text-xl font-medium">{t.title}</h1>
        <p className="m-0 text-sm text-muted-foreground">{t.text}</p>
        <a href="/" className={`${button} bg-brand-gradient text-white`}>Go to My DocFlow</a>
      </div>
    );
  } else {
    const { invite } = view;
    const signedInAs = kc.authenticated ? (kc.tokenParsed?.email ?? "").toLowerCase() : null;
    const wrongEmail = signedInAs !== null && signedInAs !== invite.email.toLowerCase();
    content = (
      <div className="space-y-5" data-state={wrongEmail ? "wrong-email" : signedInAs ? "signed-in" : "signed-out"}>
        <div className="space-y-1">
          <p className="m-0 text-sm text-muted-foreground">{invite.invitedBy.name ?? "Someone"} invited you to join</p>
          <h1 className="m-0 text-2xl font-medium">{invite.organisation.name}</h1>
          {invite.product && <p className="m-0 text-sm text-muted-foreground">on {invite.product.name}</p>}
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Role</dt><dd className="m-0 mt-0.5 font-medium">Member</dd></div>
          <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Products</dt><dd className="m-0 mt-0.5 font-medium">{invite.products.map((p) => p.name).join(", ") || "—"}</dd></div>
          <div className="col-span-2"><dt className="text-xs uppercase tracking-wide text-muted-foreground">Invitation for</dt><dd className="m-0 mt-0.5 font-medium">{invite.email}</dd></div>
        </dl>

        {error && <p role="alert" className="m-0 rounded-xl border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive">{error}</p>}

        {signedInAs === null ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${button} bg-brand-gradient text-white`} onClick={() => kc.login({ redirectUri: here, loginHint: invite.email })}>Sign in to accept</button>
            <button type="button" className={`${button} border border-primary text-primary`} onClick={() => kc.register({ redirectUri: here, loginHint: invite.email })}>Create an account</button>
          </div>
        ) : wrongEmail ? (
          <div className="space-y-3">
            <p role="alert" className="m-0 rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning">
              This invitation was sent to <strong>{invite.email}</strong>, but you are signed in as <strong>{signedInAs}</strong>. Sign out, then sign in or create an account with {invite.email}.
            </p>
            <button type="button" className={`${button} bg-brand-gradient text-white`} onClick={() => kc.logout({ redirectUri: here })}>Sign out and use {invite.email}</button>
          </div>
        ) : (
          <button type="button" className={`${button} bg-brand-gradient text-white`} disabled={view.kind === "joining"} onClick={() => void join(invite)}>
            {view.kind === "joining" ? "Joining…" : `Join ${invite.organisation.name}`}
          </button>
        )}
      </div>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center bg-muted p-4">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-8 shadow-card">{content}</section>
    </main>
  );
}
