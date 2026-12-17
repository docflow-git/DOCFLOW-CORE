import { useCallback, useEffect, useState } from 'react';
import { RotateCw, Trash2, UserMinus } from 'lucide-react';
import {
  Badge, Button, ConfirmDialog, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Skeleton, Table, TBody, Td, Th, THead, Tr,
} from '@/shared/ui';
import { useCan } from '@/app/AdminMe';
import {
  getInvitations, getMembers, removeMember, resendInvitation, revokeInvitation,
  type InvitationStatus, type MemberRole, type MemberStatus, type OrgInvitation, type OrgMember, type Seat,
} from '../members-api';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const roleVariant: Record<MemberRole, 'info' | 'warning' | 'neutral'> = { owner: 'info', admin: 'warning', member: 'neutral' };
const statusVariant: Record<MemberStatus, 'success' | 'warning' | 'neutral'> = { active: 'success', deactivated: 'warning', removed: 'neutral' };
const invitationVariant: Record<InvitationStatus, 'info' | 'success' | 'warning' | 'neutral'> = { pending: 'info', accepted: 'success', expired: 'warning', revoked: 'neutral' };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const textarea = 'flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface Props {
  orgId: string;
  /** Product code -> name, for the organisation's products. Unknown codes are shown as they are. */
  productNames: Record<string, string>;
}

/**
 * Members tab of an organisation (Core Admin): members, seats per product, and invitations. Everyone on staff can look;
 * Remove, Resend and Revoke are for platform_admin (the API refuses them for support either way). Staff never change roles
 * or products, and never the owner.
 */
export function OrganisationMembersTab({ orgId, productNames }: Props) {
  const { manage } = useCan();
  const [data, setData] = useState<{ members: OrgMember[]; seats: Seat[]; invitations: OrgInvitation[] } | null>(null);
  const [showRemoved, setShowRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<OrgMember | null>(null);
  const [revoking, setRevoking] = useState<OrgInvitation | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [current, removed, invitations] = await Promise.all([getMembers(orgId), showRemoved ? getMembers(orgId, true) : null, getInvitations(orgId)]);
      setData({ members: [...current.members, ...(removed?.members ?? [])], seats: current.seats, invitations });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the members');
    }
  }, [orgId, showRemoved]);

  useEffect(() => { setData(null); setNotice(null); void load(); }, [load]);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      await action();
      setNotice(done);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const name = (code: string) => productNames[code] ?? code;
  const products = (codes: string[]) =>
    codes.length ? <div className="flex flex-wrap gap-1">{codes.map((c) => <Badge key={c} variant="neutral" title={c}>{name(c)}</Badge>)}</div> : <span className="text-muted-foreground">—</span>;

  if (!data && !error) return <div className="grid gap-2"><Skeleton className="h-8" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;

  return (
    <div className="flex flex-col gap-5">
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-300">{notice}</p>}

      {data && (
        <>
          <section>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Seats</h3>
            {data.seats.length ? (
              <div className="flex flex-wrap gap-2">
                {data.seats.map((s) => (
                  <div key={s.product} className="rounded-lg border px-3 py-2 text-sm">
                    <p className="font-medium">{name(s.product)}</p>
                    <p className="text-muted-foreground">
                      {s.live ? `${s.used} / ${s.limit ?? 'Unlimited'} used` : `${s.used} used · no live subscription`}
                    </p>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted-foreground">No products yet.</p>}
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Members ({data.members.length})</h3>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} /> Show removed
              </label>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <THead><Tr className="hover:bg-transparent">
                  <Th>Person</Th><Th>Role</Th><Th>Products</Th><Th>Status</Th><Th>Joined</Th>{manage && <Th className="w-10"><span className="sr-only">Actions</span></Th>}
                </Tr></THead>
                <TBody>
                  {data.members.map((m) => (
                    <Tr key={m.userId}>
                      <Td>
                        <p className="font-medium">{[m.firstName, m.lastName].filter(Boolean).join(' ') || m.email}</p>
                        <p className="text-xs text-muted-foreground">{m.email}</p>
                      </Td>
                      <Td><Badge variant={roleVariant[m.role]}>{cap(m.role)}</Badge></Td>
                      <Td>{products(m.products)}</Td>
                      <Td><Badge variant={statusVariant[m.status]}>{cap(m.status)}</Badge></Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{day(m.joinedAt)}</Td>
                      {manage && (
                        <Td>
                          {!m.isOwner && m.status !== 'removed' && (
                            <Button variant="ghost" size="icon" disabled={busy} onClick={() => setRemoving(m)} aria-label={`Remove ${m.email}`} title="Remove from the organisation">
                              <UserMinus className="h-4 w-4" />
                            </Button>
                          )}
                        </Td>
                      )}
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Invitations ({data.invitations.length})</h3>
            {data.invitations.length ? (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <THead><Tr className="hover:bg-transparent">
                    <Th>Email</Th><Th>Role</Th><Th>Products</Th><Th>Status</Th><Th>Sent</Th><Th>Expires</Th>{manage && <Th className="w-20"><span className="sr-only">Actions</span></Th>}
                  </Tr></THead>
                  <TBody>
                    {data.invitations.map((i) => {
                      const open = i.status === 'pending' || i.status === 'expired';
                      return (
                        <Tr key={i.id}>
                          <Td className="break-all">{i.email}</Td>
                          <Td><Badge variant={i.role === 'admin' ? 'warning' : 'neutral'}>{cap(i.role)}</Badge></Td>
                          <Td>{products(i.products)}</Td>
                          <Td><Badge variant={invitationVariant[i.status]}>{cap(i.status)}</Badge></Td>
                          <Td className="whitespace-nowrap text-muted-foreground">{day(i.lastSentAt ?? i.createdAt)}</Td>
                          <Td className="whitespace-nowrap text-muted-foreground">{i.status === 'accepted' || i.status === 'revoked' ? '—' : day(i.expiresAt)}</Td>
                          {manage && (
                            <Td>
                              {open && (
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" disabled={busy} title="Resend (new link, new expiry)" aria-label={`Resend the invitation to ${i.email}`}
                                    onClick={() => run(() => resendInvitation(orgId, i.id), `Invitation sent again to ${i.email}.`)}>
                                    <RotateCw className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" disabled={busy} title="Revoke" aria-label={`Revoke the invitation to ${i.email}`} onClick={() => setRevoking(i)}>
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </Td>
                          )}
                        </Tr>
                      );
                    })}
                  </TBody>
                </Table>
              </div>
            ) : <p className="text-sm text-muted-foreground">No invitations.</p>}
          </section>
        </>
      )}

      <RemoveMemberDialog
        member={removing}
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={(reason) => {
          const m = removing!;
          setRemoving(null);
          void run(() => removeMember(orgId, m.userId, reason), `${m.email} was removed from the organisation.`);
        }}
      />
      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title="Revoke this invitation?"
        description={revoking ? `The link sent to ${revoking.email} stops working and its seat is freed.` : ''}
        confirmLabel="Revoke"
        onConfirm={() => { const i = revoking!; void run(() => revokeInvitation(orgId, i.id), `The invitation to ${i.email} was revoked.`); }}
      />
    </div>
  );
}

/** Asks why before removing a member: the reason (10-500 characters) goes into the audit log. */
function RemoveMemberDialog({ member, busy, onClose, onConfirm }: { member: OrgMember | null; busy: boolean; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  useEffect(() => setReason(''), [member?.userId]);
  const trimmed = reason.trim();
  const tooShort = trimmed.length < 10;

  return (
    <Dialog open={!!member} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {member?.email}?</DialogTitle>
          <DialogDescription>
            They lose access to this organisation in every product. They can be invited again later.
          </DialogDescription>
        </DialogHeader>
        <Field id="remove-reason" label="Reason" help="At least 10 characters. Kept in the audit log." error={reason && tooShort ? 'At least 10 characters' : false}>
          <textarea id="remove-reason" className={textarea} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="For example: requested by the owner by phone" />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="destructive" disabled={tooShort || busy} onClick={() => onConfirm(trimmed)}>Remove member</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
