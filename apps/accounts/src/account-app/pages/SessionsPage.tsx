import { useCallback, useEffect, useState } from "react";
import { Monitor } from "lucide-react";
import { Badge, Button } from "@docflow/ui";
import { listSessions, revokeOtherSessions, revokeSession, type Session } from "../keycloak";
import { ErrorNote, formatDate, Loading, PageHeader, Panel } from "../ui";

export function SessionsPage() {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => listSessions().then(setSessions, e => setError(e instanceof Error ? e.message : "Could not load sessions")), []);
  useEffect(() => void load(), [load]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  const others = sessions?.filter(s => !s.current).length ?? 0;

  return (
    <>
      <PageHeader title="Sessions" description="Where you're signed in to DocFlow. Sign out of any device you don't recognise." />
      {error && (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {!sessions ? (
        <Loading />
      ) : (
        <Panel
          title="Signed-in devices"
          action={
            others > 0 && (
              <Button type="button" variant="outline" className="h-10" disabled={busy !== null} onClick={() => void run("all", revokeOtherSessions)}>
                Sign out all other devices
              </Button>
            )
          }
        >
          <ul className="divide-y divide-border">
            {sessions.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
                <div className="flex items-center gap-4">
                  <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground">
                    <Monitor className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      {s.browser || "Unknown browser"}
                      {s.current && <Badge variant="success">This device</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {s.ipAddress} · Signed in {formatDate(s.started * 1000)} · Last active {formatDate(s.lastAccess * 1000)}
                    </p>
                  </div>
                </div>
                {!s.current && (
                  <Button type="button" variant="ghost" className="h-10 text-destructive" disabled={busy !== null} onClick={() => void run(s.id, () => revokeSession(s.id))}>
                    {busy === s.id ? "Signing out…" : "Sign out"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
