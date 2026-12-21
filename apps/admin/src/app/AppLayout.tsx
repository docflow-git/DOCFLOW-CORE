import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronsUpDown, Clock, ExternalLink, Home, LogOut, Menu, Moon, Search, ShieldCheck, Sun } from 'lucide-react';
import { Avatar, Button, ConfirmDialog, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { useTheme } from '@/shared/hooks/useTheme';
import { keycloak } from '../keycloak';
import { AdminMeProvider, roleLabel, useAdminMe } from './AdminMe';
import { CommandPalette } from './CommandPalette';
import { navFor, navSections } from './nav';

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { dark, toggle } = useTheme();
  const { pathname } = useLocation();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  const section = navSections.find((s) => s.items.some((i) => i.to === pathname));
  const page = section?.items.find((i) => i.to === pathname)?.label ?? 'Not found';
  const { me } = useAdminMe();
  const name = me?.name ?? '';
  const crumb = 'text-sm text-muted-foreground';
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-sidebar px-4 md:px-6">
      <Button variant="ghost" size="icon" className="md:hidden" onClick={onMenu} aria-label="Open menu"><Menu className="h-5 w-5" /></Button>
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
        <Link to="/" aria-label="Home" className={crumb}><Home className="h-4 w-4" /></Link>
        <span className={crumb}>/</span>
        {section && <><span className={cn(crumb, 'hidden text-brand sm:inline')}>{section.title}</span><span className={cn(crumb, 'hidden sm:inline')}>/</span></>}
        <span className="truncate text-sm font-semibold text-ink">{page}</span>
      </nav>
      <div className="ml-auto flex items-center gap-3">
        <Button variant="outline" size="icon" className="h-9 w-9 rounded-full" onClick={toggle} aria-label="Toggle theme">
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <div className="hidden items-center gap-2.5 sm:flex">
          <span className="h-7 w-7 shrink-0 rounded-full bg-brand-gradient" aria-hidden />
          <span className="text-sm font-medium text-ink">DocFlow Core</span>
          {me && <span className="rounded-full bg-brand-soft px-3.5 py-1.5 text-sm font-medium text-brand dark:text-white">{roleLabel(me.roles)}</span>}
        </div>
        <div className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm text-ink">
          <Clock className="h-4 w-4" />
          <span className="hidden sm:inline">{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
          <Avatar name={name} className="h-6 w-6 text-[9px]" />
        </div>
      </div>
    </header>
  );
}

function SidebarBody({ onSearch, onLogout, onNavigate }: { onSearch: () => void; onLogout: () => void; onNavigate?: () => void }) {
  const { me, status } = useAdminMe();
  const apiUp = status === 'loading' ? null : status === 'ready';
  const email = me?.email ?? '';
  const name = me?.name ?? '';

  return (
    <div className="flex h-full flex-col bg-sidebar font-medium text-sidebar-text">
      <div className="flex items-center gap-3 px-5 pb-3 pt-5">
        <span className="h-10 w-10 shrink-0 rounded-full bg-brand-gradient shadow-sm" aria-hidden />
        <div className="leading-tight">
          <p className="text-[22px] font-semibold text-ink">DocFlow <span className="text-brand">Core</span></p>
        </div>
      </div>

      <div className="px-4 pb-2">
        <div className="flex items-center gap-3 rounded-xl border border-input bg-sidebar p-2.5 shadow-sm">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><ShieldCheck className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold text-ink">Core Admin</p>
            <p className="truncate text-xs font-normal text-sidebar-muted">Platform administration</p>
          </div>
          <ChevronsUpDown className="h-4 w-4 text-sidebar-muted" />
        </div>
      </div>

      <div className="px-4 pt-1">
        <button onClick={onSearch} className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-sidebar-text hover:bg-sidebar-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Search className="h-[18px] w-[18px]" /> <span className="flex-1 text-left">Search</span>
          <kbd className="rounded-md border border-input px-1.5 py-0.5 font-sans text-[10px] font-medium text-sidebar-muted">Ctrl+K</kbd>
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-4 py-2">
        {navFor(me?.roles ?? []).map((s) => (
          <div key={s.title} className="mb-3">
            <p className="mb-1 px-3 pt-2 text-xs font-normal text-sidebar-muted">{s.title}</p>
            <div className="flex flex-col gap-0.5">
              {s.items.map(({ label, to, icon: Icon, external }) => external ? (
                <a
                  key={to}
                  href={to}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onNavigate}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors hover:bg-sidebar-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="h-[18px] w-[18px]" /> <span className="flex-1">{label}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sidebar-muted" aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive ? 'bg-brand-soft font-semibold text-brand dark:bg-[rgb(110_82_190)] dark:text-white' : 'hover:bg-sidebar-hover',
                    )
                  }
                >
                  <Icon className="h-[18px] w-[18px]" /> {label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-3">
        <div className="flex items-center gap-2.5 rounded-lg p-1.5">
          <span className="relative">
            <Avatar name={name} className="h-9 w-9 text-sm" />
            <span
              title={`API ${apiUp === null ? 'checking' : apiUp ? 'online' : 'offline'}`}
              className={cn('absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-sidebar', apiUp ? 'bg-green-500' : apiUp === false ? 'bg-amber-500' : 'bg-sidebar-muted')}
            />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <p className="truncate text-xs font-normal text-sidebar-muted">{email}</p>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onLogout} aria-label="Log out"><LogOut className="h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((o) => !o); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const body = (onNavigate?: () => void) => (
    <SidebarBody onSearch={() => { onNavigate?.(); setPalette(true); }} onLogout={() => setConfirmLogout(true)} onNavigate={onNavigate} />
  );

  return (
    <div className="min-h-screen bg-page">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border/60 md:block">{body()}</aside>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent className="left-0 right-auto w-72 max-w-[80vw] border-l-0 border-r p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navigation</SheetDescription>
          {body(() => setMenu(false))}
        </SheetContent>
      </Sheet>

      <div className="md:pl-64">
        <TopBar onMenu={() => setMenu(true)} />
      <main>
        <div className="flex w-full flex-col gap-6 p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
      </div>

      <CommandPalette open={palette} onOpenChange={setPalette} />
      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title="Log out?"
        description="You will need to sign in again to use Core Admin."
        confirmLabel="Log out"
        onConfirm={() => keycloak.logout({ redirectUri: window.location.origin })}
      />
    </div>
  );
}

export function AppLayout() {
  return <AdminMeProvider><AppShell /></AdminMeProvider>;
}
