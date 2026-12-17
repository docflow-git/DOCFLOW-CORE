import { useEffect, useState, type ReactNode } from 'react';
import { Badge, Sheet, SheetContent, SheetDescription, SheetTitle, Skeleton, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { getUser, type AdminUser, type AdminUserDetail, type UserMembership } from '../api';
import { dateTime } from './UsersTable';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const roleVariant: Record<UserMembership['role'], 'info' | 'warning' | 'neutral'> = { owner: 'info', admin: 'warning', member: 'neutral' };
const statusVariant: Record<UserMembership['status'], 'success' | 'warning' | 'neutral'> = { active: 'success', deactivated: 'warning', removed: 'neutral' };

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 break-all text-sm font-medium">{children}</dd>
  </div>
);

/** Side panel for one customer: their profile and every organisation they belong to, with their role there. Read-only. */
export function UserPanel({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDetail(null); setError(null);
    if (!user) return;
    let stale = false;
    getUser(user.id).then((d) => { if (!stale) setDetail(d); }).catch((e) => { if (!stale) setError(e instanceof Error ? e.message : 'Could not load this user'); });
    return () => { stale = true; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={!!user} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-2xl overflow-y-auto">
        {user && (
          <>
            <div className="pr-6">
              <SheetTitle className="text-lg font-semibold">{user.name ?? user.email}</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">{user.email}</SheetDescription>
            </div>

            <dl className="grid grid-cols-2 gap-4">
              <Row label="Status"><Badge variant={user.status === 'active' ? 'success' : user.status === 'disabled' ? 'warning' : 'danger'}>{cap(user.status)}</Badge></Row>
              <Row label="Email verified">{user.emailVerified ? 'Yes' : 'No'}</Row>
              <Row label="Last login">{dateTime(user.lastLoginAt)}</Row>
              <Row label="Joined">{day(user.createdAt)}</Row>
              <Row label="User ID"><span className="font-mono text-xs">{user.id}</span></Row>
            </dl>

            <section>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Organisations</h3>
              {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300">{error}</p>}
              {!detail && !error ? (
                <div className="grid gap-2"><Skeleton className="h-8" /><Skeleton className="h-8" /></div>
              ) : detail && detail.memberships.length ? (
                <div className="rounded-lg border">
                  <Table>
                    <THead><Tr className="hover:bg-transparent"><Th>Organisation</Th><Th>Role</Th><Th>Products</Th><Th>Status</Th><Th>Joined</Th></Tr></THead>
                    <TBody>
                      {detail.memberships.map((m) => (
                        <Tr key={m.organisation.id}>
                          <Td>
                            <p className="font-medium">{m.organisation.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">{m.organisation.publicCode}{m.organisation.status !== 'active' ? ` · ${m.organisation.status}` : ''}</p>
                          </Td>
                          <Td><Badge variant={roleVariant[m.role]}>{cap(m.role)}</Badge></Td>
                          <Td>{m.products.length ? <div className="flex flex-wrap gap-1">{m.products.map((p) => <Badge key={p}>{p}</Badge>)}</div> : <span className="text-muted-foreground">—</span>}</Td>
                          <Td><Badge variant={statusVariant[m.status]}>{cap(m.status)}</Badge></Td>
                          <Td className="whitespace-nowrap text-muted-foreground">{day(m.status === 'removed' ? m.removedAt : m.joinedAt)}</Td>
                        </Tr>
                      ))}
                    </TBody>
                  </Table>
                </div>
              ) : detail ? <p className="text-sm text-muted-foreground">Not a member of any organisation.</p> : null}
            </section>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
