import { useEffect, useState, type FormEvent } from "react";
import { Avatar, Badge, Button, Input, Label } from "@docflow/ui";
import { getProfile, saveProfile, type Profile } from "../keycloak";
import { ErrorNote, Loading, PageHeader, Panel } from "../ui";

function ReadOnly({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-[15px] text-foreground">{value || "-"}</dd>
    </div>
  );
}

export function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getProfile().then(setProfile, e => setError(e instanceof Error ? e.message : "Could not load your profile"));
  }, []);

  if (error && !profile) return <ErrorNote>{error}</ErrorNote>;
  if (!profile) return <Loading />;

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || profile.username;
  const startEdit = () => {
    setFirst(profile.firstName ?? "");
    setLast(profile.lastName ?? "");
    setError(null);
    setSaved(false);
    setEditing(true);
  };
  const valid = first.trim().length > 0 && last.trim().length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = { ...profile, firstName: first.trim(), lastName: last.trim() };
      await saveProfile(next);
      setProfile(next);
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your changes");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Profile" description="Your personal information across all DocFlow products." />
      {saved && <p role="status" className="mb-4 rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success">Your profile was updated.</p>}

      <Panel>
        <div className="flex items-center justify-between gap-4 p-6">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={fullName} className="size-16 text-xl" />
            <div className="min-w-0">
              <p className="truncate text-xl font-medium text-foreground">{fullName}</p>
              <p className="flex items-center gap-2 truncate text-sm text-muted-foreground">
                {profile.email}
                {profile.emailVerified && <Badge variant="success">Verified</Badge>}
              </p>
            </div>
          </div>
          {!editing && (
            <Button type="button" onClick={startEdit} className="h-11 shrink-0">
              Edit
            </Button>
          )}
        </div>

        <div className="border-t border-border px-6 py-6">
          {editing ? (
            <form onSubmit={submit} className="grid max-w-xl gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="first">First name</Label>
                  <Input id="first" autoFocus value={first} onChange={e => setFirst(e.target.value)} autoComplete="given-name" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="last">Last name</Label>
                  <Input id="last" value={last} onChange={e => setLast(e.target.value)} autoComplete="family-name" />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={profile.email ?? ""} disabled readOnly />
                <p className="text-xs text-muted-foreground">Your email is your sign-in name and can&apos;t be changed here.</p>
              </div>
              {error && <ErrorNote>{error}</ErrorNote>}
              <div className="flex gap-3">
                <Button type="submit" disabled={!valid || busy}>
                  {busy ? "Saving…" : "Save changes"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <ReadOnly label="First name" value={profile.firstName} />
              <ReadOnly label="Last name" value={profile.lastName} />
              <ReadOnly label="Email" value={profile.email} />
              <ReadOnly label="Username" value={profile.username} />
            </dl>
          )}
        </div>
      </Panel>
    </>
  );
}
