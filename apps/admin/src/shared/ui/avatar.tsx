import { cn } from '../lib/cn';

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand', className)}>
      {initials}
    </span>
  );
}
