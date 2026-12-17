"use client";

import { useCallback, useEffect, useState } from "react";
import { UserMinus } from "lucide-react";
import { Badge } from "@docflow/ui";
import { DashboardShell } from "@/components/dashboard-shell";
import { getKeycloak } from "@/lib/keycloak";
import { getMembers, memberErrorMessage, removeMember, type Invitation, type Member } from "@/lib/members";
import { useCurrentOrg, useOrganisations } from "@/lib/orgs";
import { canRemove, day, personName, ROLE_TEXT } from "./member-ui";
import { ConfirmModal } from "./modal";
import { ProductChips } from "./product-chip";

/** `showInvitations`: the API includes the pending invitations for the owner (and an admin left in the database). */
type Data = { members: Member[]; invitations: Invitation[]; showInvitations: boolean };
const statusVariant = { active: "success", deactivated: "warning", removed: "outline" } as const;
const iconButton = "grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50";
const th = "px-4 py-3 font-medium";

/**
 * Organisation -> Members, for the organisation selected in the header. Read-only: people are invited, given roles and managed
 * inside each product (KYB's Team page). Here: every member with their products (chips), and the pending invitations (owner and
 * admins). Seats are on the Subscriptions page. The one action is "Remove from organisation" (offboarding from every product at once),
 * for the owner only. Organisation roles shown: Owner and Member (MVP).
 */
export function MembersPage() {
  const org = useCurrentOrg();
  const { status: orgStatus, error: orgError, reload: reloadOrgs } = useOrganisations();
  const myEmail = ((getKeycloak().tokenParsed as { email?: string } | undefined)?.email ?? "").toLowerCase();
  const isOwner = org?.role === "owner";

  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);

  const load = useCallback(async () => {
    if (!org) return;
    try {
      const { members, invitations } = await getMembers(org.id);
      setData({ members, invitations: invitations ?? [], showInvitations: invitations !== undefined });
      setError(null);
    } catch (e) {
      setError(memberErrorMessage(e));
    }
  }, [org?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setData(null); setNotice(null); void load(); }, [load]);

  const remove = async (m: Member) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      await removeMember(org!.id, m.userId);
      setNotice(`${m.email} was removed from the organisation and every product.`);
    } catch (e) {
      setError(memberErrorMessage(e));
    } finally {
      await load();
      setBusy(false);
    }
  };

  const names = Object.fromEntries((org?.products ?? []).map((p) => [p.code, p.name]));
  const productName = (code: string) => names[code] ?? code;

  let body: React.ReactNode;
  if (orgStatus === "error") {
    body = <div role="alert" className="space-y-2 text-sm"><p className="m-0">We could not load your organizations: {orgError}</p><button type="button" className="font-medium underline" onClick={reloadOrgs}>Try again</button></div>;
  } else if (!org) {
    body = <p role="status" className="m-0 text-sm text-muted-foreground">Loading…</p>;
  } else if (!data) {
    body = error ? <p role="alert" className="m-0 text-sm text-destructive">{error}</p> : <p role="status" className="m-0 text-sm text-muted-foreground">Loading members…</p>;
  } else {
    body = (
      <div className="space-y-8">
        {error && <p role="alert" className="m-0 rounded-xl border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="m-0 rounded-xl border border-success-border bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}

        <section aria-labelledby="members-title">
          <h2 id="members-title" className="m-0 mb-1 text-base font-medium">Members ({data.members.length})</h2>
          <p className="m-0 mb-3 text-sm text-muted-foreground">People are invited and given roles inside each product.</p>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className={th}>Name</th><th className={th}>Email</th><th className={th}>Organisation role</th>
                  <th className={th}>Products</th><th className={th}>Status</th><th className={th}>Joined</th>
                  {isOwner && <th className="px-4 py-3"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.members.map((m) => (
                  <tr key={m.userId} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium">{personName(m)}{m.email.toLowerCase() === myEmail && <span className="ml-1 text-xs text-muted-foreground">(you)</span>}</td>
                    <td className="px-4 py-3 text-muted-foreground">{m.email}</td>
                    <td className="px-4 py-3"><Badge variant={m.isOwner ? "info" : "default"}>{ROLE_TEXT[m.role]}</Badge></td>
                    {/* Later each chip also shows the person's role in that product ("KYB · Maker"): ProductChips `labels`. */}
                    <td className="px-4 py-3"><ProductChips codes={m.products} name={productName} /></td>
                    <td className="px-4 py-3"><Badge variant={statusVariant[m.status]}>{m.status[0]!.toUpperCase() + m.status.slice(1)}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{day(m.joinedAt)}</td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right">
                        {canRemove({ role: org.role, email: myEmail }, m) && (
                          <button type="button" className={iconButton} disabled={busy} onClick={() => setRemoving(m)} aria-label={`Remove ${m.email} from the organisation`} title="Remove from organisation (all products)">
                            <UserMinus className="size-4" aria-hidden />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {data.showInvitations && (
          <section aria-labelledby="invitations-title">
            <h2 id="invitations-title" className="m-0 mb-1 text-base font-medium">Pending invitations ({data.invitations.length})</h2>
            <p className="m-0 mb-3 text-sm text-muted-foreground">Resend or cancel an invitation in the product it was sent from.</p>
            {data.invitations.length ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className={th}>Email</th><th className={th}>Products</th><th className={th}>Invited by</th><th className={th}>Expires</th></tr>
                  </thead>
                  <tbody>
                    {data.invitations.map((i) => (
                      <tr key={i.id} className="border-b border-border last:border-0">
                        <td className="px-4 py-3">{i.email}</td>
                        <td className="px-4 py-3"><ProductChips codes={i.products} name={productName} /></td>
                        <td className="px-4 py-3 text-muted-foreground">{i.invitedBy.email ?? "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3">{i.status === "expired" ? <Badge variant="warning">Expired</Badge> : day(i.expiresAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="m-0 text-sm text-muted-foreground">No pending invitations.</p>}
          </section>
        )}

        <ConfirmModal open={!!removing} title={`Remove ${removing?.email ?? ""} from the organisation?`} confirmLabel="Remove" busy={busy}
          message="They lose access to this organisation in every product at once. A product can invite them again later."
          onClose={() => setRemoving(null)}
          onConfirm={() => { const m = removing!; setRemoving(null); void remove(m); }} />
      </div>
    );
  }

  return (
    <DashboardShell>
      <section className="rounded-2xl border border-border bg-white">
        <div className="border-b border-border px-6 py-5 sm:px-8">
          <h1 className="m-0 text-xl font-medium">Members</h1>
          {org && <p className="m-0 mt-1 text-sm text-muted-foreground">{org.name}</p>}
        </div>
        <div className="p-6 sm:p-8">{body}</div>
      </section>
    </DashboardShell>
  );
}
