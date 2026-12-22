import { useState } from 'react';
import { X } from 'lucide-react';
import { Button, Input } from '@/shared/ui';
import { filterOptions, selectedChips, toggleId, type PickOption } from '../picker';

interface Props {
  id: string; label: string; options: PickOption[]; value: string[]; onChange: (ids: string[]) => void;
  status: 'loading' | 'ready' | 'error'; error?: string; onRetry: () => void; disabled?: boolean; emptyText: string;
}

/** Searchable multi-select: shows names, reports ids only. */
export function MultiPicker({ id, label, options, value, onChange, status, error, onRetry, disabled, emptyText }: Props) {
  const [q, setQ] = useState('');
  const shown = filterOptions(options, q).slice(0, 50);
  const chips = selectedChips(value, options);
  return (
    <div className="grid gap-2" role="group" aria-labelledby={`${id}-l`}>
      <span id={`${id}-l`} className="text-sm font-medium">{label}{value.length ? ` (${value.length})` : ''}</span>
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">{chips.map((c) => (
          <li key={c.id} className="flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs">{c.label}
            {!disabled && <button type="button" aria-label={`Remove ${c.label}`} onClick={() => onChange(toggleId(value, c.id))}><X className="h-3 w-3" /></button>}</li>))}</ul>)}
      {status === 'loading' && <p className="text-xs text-muted-foreground">Loading…</p>}
      {status === 'error' && <p className="text-xs text-destructive">{error ?? 'Could not load.'} <Button type="button" size="sm" variant="ghost" onClick={onRetry}>Retry</Button></p>}
      {status === 'ready' && !disabled && (options.length === 0 ? <p className="text-xs text-muted-foreground">{emptyText}</p> : (
        <>
          <Input id={id} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-40 overflow-y-auto rounded-md border" aria-label={`${label} options`}>
            {shown.length === 0 && <li className="px-3 py-2 text-xs text-muted-foreground">No matches.</li>}
            {shown.map((o) => (
              <li key={o.id}><label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted">
                <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={value.includes(o.id)} onChange={() => onChange(toggleId(value, o.id))} />
                <span>{o.label}</span><span className="ml-auto text-xs text-muted-foreground">{o.hint}</span></label></li>))}
          </ul>
        </>))}
      {!chips.length && (disabled || status !== 'ready') && <p className="text-xs text-muted-foreground">No restriction.</p>}
    </div>
  );
}
