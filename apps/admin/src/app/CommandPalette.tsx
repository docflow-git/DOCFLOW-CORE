import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui';
import { navFor, type NavItem } from './nav';
import { useAdminMe } from './AdminMe';

/** Ctrl/⌘+K "go to" palette. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  /** In-app routes navigate; another DocFlow app (KYB templates) opens in a new tab. */
  const go = (item: NavItem) => (item.external ? window.open(item.to, '_blank', 'noopener,noreferrer') : navigate(item.to));
  useEffect(() => { if (!open) setQ(''); }, [open]);
  const { me } = useAdminMe();
  const items = navFor(me?.roles ?? []).flatMap((s) => s.items).filter((n) => n.label.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[20%] max-w-lg translate-y-0 gap-0 p-0">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Jump to a page</DialogDescription>
        <div className="flex items-center gap-3 border-b px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && items[0]) { go(items[0]); onOpenChange(false); } }}
            placeholder="Go to…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul className="max-h-72 overflow-y-auto p-2">
          {items.map((item) => { const { label, to, icon: Icon } = item; return (
            <li key={to}>
              <button
                onClick={() => { go(item); onOpenChange(false); }}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            </li>
          ); })}
          {!items.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No results</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
