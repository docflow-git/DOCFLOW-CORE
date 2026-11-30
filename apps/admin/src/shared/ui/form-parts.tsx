import type { ReactNode } from 'react';
import { Label } from './label';

export function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4">
      <div className="border-b pb-2">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function Field({ id, label, help, error, children }: { id: string; label: string; help: string; error?: string | false; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p className={error ? 'text-xs leading-snug text-destructive' : 'text-xs leading-snug text-muted-foreground'}>{error || help}</p>
    </div>
  );
}
