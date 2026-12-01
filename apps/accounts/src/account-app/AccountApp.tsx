import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, LogOut, Monitor, ShieldCheck, UserRound } from "lucide-react";
import { Avatar, cn } from "@docflow/ui";
import { DocFlowLogo } from "../login/components/DocFlowLogo";
import { BASE_PATH, initAuth, keycloak, WEBSITE_URL } from "./keycloak";
import { ProfilePage } from "./pages/ProfilePage";
import { SecurityPage } from "./pages/SecurityPage";
import { SessionsPage } from "./pages/SessionsPage";

const NAV = [
  { path: "profile", label: "Profile", icon: UserRound, page: <ProfilePage /> },
  { path: "security", label: "Security", icon: ShieldCheck, page: <SecurityPage /> },
  { path: "sessions", label: "Sessions", icon: Monitor, page: <SessionsPage /> }
] as const;

/** Tiny History-API router under BASE_PATH: three pages, no extra dependency. Unknown paths fall back to Profile. */
const pageOf = (pathname: string) => pathname.replace(BASE_PATH, "").replace(/\/+$/, "").split("/")[0] ?? "";
function usePath() {
  const [path, setPath] = useState(pageOf(window.location.pathname));
  useEffect(() => {
    const onPop = () => setPath(pageOf(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const go = useCallback((to: string) => {
    window.history.pushState(null, "", BASE_PATH + to);
    setPath(to);
  }, []);
  return [path, go] as const;
}

function Shell({ children }: { children: ReactNode }) {
  return <div className="df-root min-h-screen">{children}</div>;
}

export function AccountApp() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [path, go] = usePath();

  useEffect(() => {
    initAuth().then(() => setReady(true), () => setFailed(true));
  }, []);

  if (failed) {
    return (
      <Shell>
        <p role="alert" className="p-10 text-center text-muted-foreground">We couldn&apos;t reach the sign-in service. Please try again in a moment.</p>
      </Shell>
    );
  }
  if (!ready) return <Shell><div className="min-h-screen" aria-busy="true" /></Shell>;

  const t = keycloak.tokenParsed as { given_name?: string; family_name?: string; preferred_username?: string; email?: string } | undefined;
  const name = [t?.given_name, t?.family_name].filter(Boolean).join(" ") || t?.preferred_username || t?.email || "Account";
  const current = NAV.find(n => n.path === path) ?? NAV[0];

  return (
    <Shell>
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-background px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <DocFlowLogo className="[&_svg]:size-8 [&_span]:text-2xl" />
          <span className="hidden h-6 w-px bg-border sm:block" />
          <span className="hidden text-sm font-medium text-muted-foreground sm:block">Account</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <a href={WEBSITE_URL} className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-accent sm:flex">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
            Back to DocFlow
          </a>
          <span className="hidden text-sm text-foreground md:block">{name}</span>
          <Avatar name={name} className="size-9" />
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)] flex-col md:flex-row">
        <aside className="shrink-0 bg-brand text-brand-foreground md:w-64">
          <nav aria-label="Account" className="flex gap-1 overflow-x-auto p-3 md:sticky md:top-16 md:flex-col md:p-4">
            {NAV.map(item => {
              const active = item.path === current.path;
              return (
                <a
                  key={item.path}
                  href={BASE_PATH + item.path}
                  aria-current={active ? "page" : undefined}
                  onClick={e => {
                    e.preventDefault();
                    go(item.path);
                  }}
                  className={cn(
                    "flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-[15px] outline-none transition focus-visible:outline-2 focus-visible:outline-ring",
                    active ? "bg-white/10 font-medium text-white" : "text-brand-muted hover:bg-white/5 hover:text-white"
                  )}
                >
                  <item.icon className={cn("size-5", active && "text-[#c4aef5]")} aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => void keycloak.logout({ redirectUri: window.location.origin + BASE_PATH })}
              className="mt-auto flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-[15px] text-brand-muted outline-none transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-ring md:mt-6"
            >
              <LogOut className="size-5" aria-hidden="true" />
              Sign out
            </button>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 bg-muted px-4 py-8 sm:px-8">
          <div className="mx-auto max-w-3xl">{current.page}</div>
        </main>
      </div>
    </Shell>
  );
}
