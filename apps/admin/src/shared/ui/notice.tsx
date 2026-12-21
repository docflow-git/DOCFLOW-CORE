import type { ReactNode } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

/** Inline result of an action: green status or red alert. */
export function Notice({ kind, children }: { kind: 'ok' | 'error' | 'info'; children: ReactNode }) {
  const tone = kind === 'ok'
    ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-200'
    : kind === 'error'
      ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300'
      : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200';
  const Icon = kind === 'ok' ? CheckCircle2 : AlertCircle;
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg border px-4 py-2.5 text-sm ${tone}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> <span>{children}</span>
    </p>
  );
}

/** Read-only banner for support staff. */
export const ReadOnlyNote = () => <Notice kind="info">You have read-only access. Changes need the platform admin role.</Notice>;

/** Underlined tab strip used by the billing pages. */
export function Tabs<K extends string>({ tabs, value, onChange, label }: { tabs: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b px-4">
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors ${value === t.key ? 'border-brand text-ink' : 'border-transparent text-muted-foreground hover:text-ink'}`}>
          {t.label}
          {t.count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs ${value === t.key ? 'bg-brand-soft text-brand' : 'bg-muted text-muted-foreground'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
