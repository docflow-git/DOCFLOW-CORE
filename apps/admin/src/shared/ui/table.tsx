import * as React from 'react';
import { cn } from '../lib/cn';

export const Table = ({ className, ...p }: React.HTMLAttributes<HTMLTableElement>) => (
  <div className="w-full overflow-x-auto"><table className={cn('w-full caption-bottom text-sm', className)} {...p} /></div>
);
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead {...p} className={cn('border-b', p.className)} />;
export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} className={cn('[&_tr:last-child]:border-0', p.className)} />;
export const Tr = (p: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...p} className={cn('border-b transition-colors hover:bg-muted', p.className)} />;
export const Th = (p: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th {...p} className={cn('h-11 whitespace-nowrap bg-muted/60 px-4 text-left align-middle text-xs font-medium text-muted-foreground text-muted-foreground', p.className)} />
);
export const Td = (p: React.TdHTMLAttributes<HTMLTableCellElement>) => <td {...p} className={cn('px-4 py-3 align-middle text-sm', p.className)} />;
