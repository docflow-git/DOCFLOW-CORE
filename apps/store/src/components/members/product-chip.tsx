import { cn } from "@docflow/ui";

/**
 * One product a person has access to, as a chip: "KYB". With `label` (the person's role in that product, coming later from the
 * product) it reads "KYB · Maker".
 */
export function ProductChip({ name, label, className }: { name: string; label?: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium", className)}>
      <span>{name}</span>
      {label && (
        <>
          <span aria-hidden className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">{label}</span>
        </>
      )}
    </span>
  );
}

/** A row of product chips, or "—" when there are none. `labels`: { productCode: role label } (optional, later). */
export function ProductChips({ codes, name, labels = {} }: { codes: string[]; name: (code: string) => string; labels?: Record<string, string | null | undefined> }) {
  if (!codes.length) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {codes.map((c) => <ProductChip key={c} name={name(c)} label={labels[c]} />)}
    </div>
  );
}
