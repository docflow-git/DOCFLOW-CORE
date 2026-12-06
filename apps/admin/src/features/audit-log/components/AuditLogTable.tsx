import { Fragment, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { ActorType, AuditEntry } from '../api';

export const actorLabel: Record<ActorType, string> = { user: 'Customer', staff: 'Staff', stripe: 'Stripe', service: 'Service', system: 'System' };
const actorVariant = { user: 'info', staff: 'neutral', stripe: 'warning', service: 'neutral', system: 'neutral' } as const satisfies Record<ActorType, string>;

/** Colour by what happened: green = went live / started, red = ended, amber = a problem, purple = created. */
function actionVariant(action: string) {
  if (/(activated|published|paid|invited)$/.test(action)) return 'success' as const;
  if (/(canceled|archived|discarded|retired|expired)$/.test(action)) return 'danger' as const;
  if (/failed$/.test(action)) return 'warning' as const;
  if (/created$/.test(action)) return 'info' as const;
  return 'neutral' as const;
}

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Dubai' });
const short = (id: string) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);
const show = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** "status: active → canceled", one line per changed field. */
function Changes({ changes }: { changes: Record<string, unknown> }) {
  const entries = Object.entries(changes);
  if (!entries.length) return <p className="text-muted-foreground">No field changes recorded.</p>;
  return (
    <ul className="grid gap-1">
      {entries.map(([field, value]) => {
        const [before, after] = Array.isArray(value) && value.length === 2 ? value : [undefined, value];
        return (
          <li key={field} className="font-mono text-xs">
            <span className="font-semibold">{field}</span>: <span className="text-muted-foreground">{show(before)}</span> → <span>{show(after)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Details({ e }: { e: AuditEntry }) {
  const meta = Object.entries(e.metadata);
  return (
    <div className="grid gap-4 px-6 py-4 text-sm md:grid-cols-3">
      <div><p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Changes</p><Changes changes={e.changes} /></div>
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Details</p>
        {e.reason && <p className="mb-1">Reason: {e.reason}</p>}
        {meta.length ? <ul className="grid gap-1">{meta.map(([k, v]) => <li key={k} className="font-mono text-xs"><span className="font-semibold">{k}</span>: {show(v)}</li>)}</ul> : !e.reason && <p className="text-muted-foreground">None.</p>}
      </div>
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Who and where</p>
        <ul className="grid gap-1 text-xs">
          <li><span className="text-muted-foreground">Actor id:</span> <span className="font-mono">{e.actor.id}</span></li>
          <li><span className="text-muted-foreground">Target id:</span> <span className="font-mono">{e.target.id}</span></li>
          {e.actor.ip && <li><span className="text-muted-foreground">IP:</span> <span className="font-mono">{e.actor.ip}</span></li>}
          {e.actor.userAgent && <li className="break-all"><span className="text-muted-foreground">Browser:</span> {e.actor.userAgent}</li>}
          {e.requestId && <li><span className="text-muted-foreground">Request:</span> <span className="font-mono">{e.requestId}</span></li>}
        </ul>
      </div>
    </div>
  );
}

export function AuditLogTable({ rows }: { rows: AuditEntry[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="w-8 pl-4" /><Th>When (Dubai)</Th><Th>Action</Th><Th>Actor</Th><Th>Target</Th><Th className="pr-6">Organisation</Th>
      </Tr></THead>
      <TBody>
        {rows.map((e) => {
          const isOpen = open === e.id;
          return (
            <Fragment key={e.id}>
              <Tr className="cursor-pointer" onClick={() => setOpen(isOpen ? null : e.id)}>
                <Td className="pl-4">
                  <button aria-expanded={isOpen} aria-label={isOpen ? 'Hide details' : 'Show details'} className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-accent">
                    <ChevronRight className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                </Td>
                <Td className="whitespace-nowrap text-muted-foreground">{when(e.occurredAt)}</Td>
                <Td><Badge variant={actionVariant(e.action)}>{e.action}</Badge></Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <Badge variant={actorVariant[e.actor.type]}>{actorLabel[e.actor.type]}</Badge>
                    <span className="text-muted-foreground">{e.actor.email ?? short(e.actor.id)}</span>
                  </div>
                </Td>
                <Td><span className="capitalize">{e.target.type}</span> <span className="font-mono text-xs text-muted-foreground">{short(e.target.id)}</span></Td>
                <Td className="pr-6">{e.organisation?.name ?? <span className="text-muted-foreground">—</span>}</Td>
              </Tr>
              {isOpen && <tr className="border-b bg-muted/40"><td colSpan={6}><Details e={e} /></td></tr>}
            </Fragment>
          );
        })}
      </TBody>
    </Table>
  );
}
