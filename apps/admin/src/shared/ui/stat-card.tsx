import type { LucideIcon } from 'lucide-react';
import { Card } from './card';
import { Skeleton } from './skeleton';

export function StatCard({ label, value, hint, icon: Icon, loading }: { label: string; value: string | number; hint: string; icon: LucideIcon; loading?: boolean }) {
  return (
    <Card className="flex items-center gap-5 rounded-xl p-5">
      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white shadow-sm"><Icon className="h-7 w-7" /></span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">{label}</p>
        {loading ? <Skeleton className="my-1 h-7 w-20" /> : <p className="text-3xl font-semibold leading-tight text-ink">{value}</p>}
        <p className="truncate text-xs text-muted-foreground">{hint}</p>
      </div>
    </Card>
  );
}
