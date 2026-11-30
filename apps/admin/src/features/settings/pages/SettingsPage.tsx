import { useState } from 'react';
import { Users } from 'lucide-react';
import { AsyncBoundary, Avatar, Badge, Button, ConfirmDialog, PageHeader, Panel, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { useList } from '@/app/useList';
import { useAppDispatch } from '@/app/store';
import { useCan } from '@/app/AdminMe';
import { removeStaff, resendInvite, type StaffMember } from '../api';
import { loadStaff, patchStaff, removeStaffLocal } from '../slice';
import { InviteStaffDialog, roleLabel } from '../components/InviteStaffDialog';

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

export function SettingsPage() {
  const staff = useList('staff', loadStaff);
  const dispatch = useAppDispatch();
  const { manage } = useCan();
  const [removing, setRemoving] = useState<StaffMember | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const run = async (id: string, work: () => Promise<void>, okText: string) => {
    setBusyId(id);
    setNotice(null);
    try { await work(); setNotice({ kind: 'ok', text: okText }); }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Something went wrong' }); }
    finally { setBusyId(null); }
  };

  const resend = (s: StaffMember) => run(s.id, async () => {
    const { sentAt } = await resendInvite(s.id);
    dispatch(patchStaff({ id: s.id, changes: { lastSentAt: sentAt, sendCount: s.sendCount + 1 } }));
  }, `Invitation re-sent to ${s.email}.`);

  const confirmRemove = () => {
    const s = removing;
    setRemoving(null);
    if (s) void run(s.id, async () => { await removeStaff(s.id); dispatch(removeStaffLocal(s.id)); }, s.status === 'invited' ? `Invitation for ${s.email} revoked.` : `${s.email} removed.`);
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage who can access the admin dashboard." />
      {notice && (
        <p role={notice.kind === 'error' ? 'alert' : 'status'} className={notice.kind === 'error' ? 'rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300' : 'rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-700 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-300'}>
          {notice.text}
        </p>
      )}
      <Panel title={`Team (${staff.items.length})`} action={manage ? <InviteStaffDialog existingEmails={staff.items.map((s) => s.email.toLowerCase())} /> : undefined}>
        <AsyncBoundary {...staff} onRetry={staff.reload} isEmpty={!staff.items.length} emptyText="No staff yet." emptyIcon={Users}>
          <Table>
            <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Member</Th><Th>Role</Th><Th>Status</Th><Th>Invited by</Th><Th>Invited on</Th>{manage && <Th className="pr-6 text-right">Actions</Th>}</Tr></THead>
            <TBody>
              {staff.items.map((s) => (
                <Tr key={s.id}>
                  <Td className="pl-6">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name ?? s.email} />
                      <div className="min-w-0"><p className="font-medium">{s.name ?? 'Not set up yet'}</p><p className="text-xs text-muted-foreground">{s.email}</p></div>
                    </div>
                  </Td>
                  <Td><Badge variant={s.role === 'platform_admin' ? 'info' : 'neutral'}>{roleLabel[s.role]}</Badge></Td>
                  <Td><Badge variant={s.status === 'active' ? 'success' : 'warning'}>{s.status === 'active' ? 'Active' : 'Invited'}</Badge></Td>
                  <Td>
                    {s.invitedBy ? (
                      <div className="min-w-0"><p className="text-sm">{s.invitedBy.name ?? s.invitedBy.email}</p>{s.invitedBy.name && <p className="text-xs text-muted-foreground">{s.invitedBy.email}</p>}</div>
                    ) : <span className="text-muted-foreground">—</span>}
                  </Td>
                  <Td className="text-muted-foreground">{date(s.invitedAt ?? s.createdAt)}</Td>
                  {manage && <Td className="pr-6 text-right">
                    {s.status === 'invited' && <Button variant="ghost" size="sm" disabled={busyId === s.id} onClick={() => void resend(s)}>Resend</Button>}
                    <Button variant="ghost" size="sm" className="text-destructive" disabled={busyId === s.id} onClick={() => setRemoving(s)}>{s.status === 'invited' ? 'Revoke' : 'Remove'}</Button>
                  </Td>}
                </Tr>
              ))}
            </TBody>
          </Table>
        </AsyncBoundary>
      </Panel>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => { if (!o) setRemoving(null); }}
        title={removing?.status === 'invited' ? 'Revoke invitation?' : 'Remove staff member?'}
        description={`${removing?.email ?? ''} will lose access to the admin dashboard.`}
        confirmLabel={removing?.status === 'invited' ? 'Revoke' : 'Remove'}
        onConfirm={confirmRemove}
      />
    </>
  );
}
