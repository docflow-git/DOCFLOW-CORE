import { useEffect, useState, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { Badge, Button, Sheet, SheetContent, SheetDescription, SheetTitle, Skeleton } from '@/shared/ui';
import { useCan } from '@/app/AdminMe';
import { getEmail, resendEmail, type EmailDetail, type EmailItem } from '../api';
import { kindLabel, statusLabel, statusVariant, when } from '../format';

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 break-words text-sm">{children}</dd>
  </div>
);

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

interface Props { email: EmailItem | null; onClose: () => void; onChanged: () => void }

/** Side panel: every field of one email, plus Resend (failed emails, platform_admin only). */
export function EmailPanel({ email, onClose, onChanged }: Props) {
  const { manage } = useCan();
  const [detail, setDetail] = useState<EmailDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDetail(null); setError(null); setDone(false);
    if (!email) return;
    let stale = false;
    getEmail(email.id).then((d) => { if (!stale) setDetail(d); }).catch((e) => { if (!stale) setError(e instanceof Error ? e.message : 'Could not load this email'); });
    return () => { stale = true; };
  }, [email?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const resend = async () => {
    if (!email) return;
    setBusy(true); setError(null);
    try {
      setDetail(await resendEmail(email.id));
      setDone(true);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not resend this email');
    } finally {
      setBusy(false);
    }
  };

  const d = detail ?? email; // the row is already enough to show the main fields while the rest loads
  const templateData = Object.entries(detail?.templateData ?? {});

  return (
    <Sheet open={!!email} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-lg overflow-y-auto">
        {d && (
          <>
            <div className="pr-6">
              <SheetTitle className="text-lg font-semibold">{kindLabel(d.kind)}</SheetTitle>
              <SheetDescription className="mt-1 break-all text-sm text-muted-foreground">To {d.to}</SheetDescription>
            </div>

            <div className="flex items-center gap-2"><Badge variant={statusVariant[d.status]}>{statusLabel[d.status]}</Badge></div>

            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300">{error}</p>}
            {done && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-300">Queued again. It will be sent within a few seconds.</p>}

            {d.status === 'failed' && d.lastError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-400/30 dark:bg-red-400/15">
                <p className="text-xs font-medium uppercase tracking-wide text-red-700 dark:text-red-300">Last error</p>
                <p className="mt-1 break-words font-mono text-xs text-red-700 dark:text-red-300">{d.lastError}</p>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              <Row label="Organisation">{d.organisation ? <>{d.organisation.name}<span className="block font-mono text-xs text-muted-foreground">{d.organisation.publicCode}</span></> : '—'}</Row>
              <Row label="Attempts">{d.attempts} / {d.maxAttempts}</Row>
              <Row label="Created">{when(d.createdAt)}</Row>
              <Row label="Sent">{when(d.sentAt)}</Row>
              {d.status === 'pending' && <Row label="Next attempt">{when(d.nextAttemptAt)}</Row>}
              {d.status !== 'failed' && d.lastError && <Row label="Last error">{d.lastError}</Row>}
              <Row label="Message id"><span className="font-mono text-xs">{show(d.messageId)}</span></Row>
              <Row label="Email id"><span className="font-mono text-xs">{d.id}</span></Row>
              {d.subscriptionId && <Row label="Subscription id"><span className="font-mono text-xs">{d.subscriptionId}</span></Row>}
            </dl>

            <section>
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Email content</h3>
              {!detail && !error ? (
                <div className="grid gap-2"><Skeleton className="h-5" /><Skeleton className="h-5" /><Skeleton className="h-5" /></div>
              ) : templateData.length ? (
                <ul className="grid gap-1.5 rounded-lg border p-3">
                  {templateData.map(([k, v]) => (
                    <li key={k} className="flex justify-between gap-4 text-sm"><span className="text-muted-foreground">{k}</span><span className="break-words text-right font-medium">{show(v)}</span></li>
                  ))}
                </ul>
              ) : detail ? <p className="text-sm text-muted-foreground">Nothing to show.</p> : null}
              <p className="mt-2 text-xs text-muted-foreground">Links and secrets are hidden.</p>
            </section>

            {d.status === 'failed' && manage && (
              <div className="mt-auto border-t pt-4">
                <Button className="w-full" onClick={resend} disabled={busy}>
                  <RotateCw className="h-4 w-4" /> {busy ? 'Queuing…' : 'Resend'}
                </Button>
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
