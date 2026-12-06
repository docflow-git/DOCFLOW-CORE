import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@docflow/ui";
import { changePassword, getPasswordDate } from "../keycloak";
import { ErrorNote, formatDate, Loading, PageHeader, Panel } from "../ui";

export function SecurityPage() {
  const [date, setDate] = useState<number | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPasswordDate().then(setDate, e => setError(e instanceof Error ? e.message : "Could not load security details"));
  }, []);

  return (
    <>
      <PageHeader title="Security" description="Keep your account safe." />
      {error && <ErrorNote>{error}</ErrorNote>}
      {date === undefined && !error ? (
        <Loading />
      ) : (
        <Panel title="Password" description="Use a strong password you don't use anywhere else.">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div className="flex items-center gap-4">
              <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground">
                <KeyRound className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium text-foreground">Password</p>
                <p className="text-sm text-muted-foreground">{date ? `Last changed ${formatDate(date)}` : "No password set"}</p>
              </div>
            </div>
            <Button type="button" variant="outline" onClick={() => void changePassword()}>
              Change password
            </Button>
          </div>
        </Panel>
      )}
    </>
  );
}
