"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { BadgeCheck, Briefcase, Globe, MapPin, Pencil, User } from "lucide-react";
import { cn } from "@docflow/ui";
import { getProfile, saveProfile, type Profile } from "@/lib/profile";

/**
 * Profile tab of /settings. Everything is stored on the Keycloak user: firstName and lastName as built-in fields, the rest as
 * user-profile attributes declared in infra/keycloak/realms/realm-docflow.json (userProfile). An attribute that is not
 * declared there is refused by Keycloak, so add it there first.
 */

type Kind = "text" | "textarea" | "date" | "select";
interface FieldDef {
  key: string;
  label: string;
  kind?: Kind;
  options?: () => { value: string; label: string }[];
  placeholder?: string;
  /** Takes the whole row. */
  wide?: boolean;
  required?: boolean;
  inputMode?: "tel" | "numeric";
}
interface SectionDef {
  id: string;
  title: string;
  icon: typeof User;
  fields: FieldDef[];
}

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "prefer-not-to-say", label: "I'd prefer not to say" },
];
const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ar", label: "العربية (Arabic)" },
];

// Region codes that are not countries.
const NOT_COUNTRIES = new Set(["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"]);
let countryCache: { value: string; label: string }[] | undefined;
function countries() {
  if (countryCache) return countryCache;
  const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const list: { value: string; label: string }[] = [];
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const label = NOT_COUNTRIES.has(code) ? undefined : names.of(code);
      if (label && label !== code) list.push({ value: code, label });
    }
  return (countryCache = list.sort((x, y) => x.label.localeCompare(y.label)));
}

let zoneCache: { value: string; label: string }[] | undefined;
function timeZones() {
  if (zoneCache) return zoneCache;
  const ids: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? ["Asia/Dubai", "UTC"];
  const now = new Date();
  const withOffset = ids.map((id) => {
    const part = (style: "longOffset" | "long") =>
      new Intl.DateTimeFormat("en", { timeZone: id, timeZoneName: style }).formatToParts(now).find((p) => p.type === "timeZoneName")?.value ?? "";
    const offset = part("longOffset").replace("GMT", "") || "+00:00";
    const minutes = offset === "+00:00" ? 0 : (offset[0] === "-" ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
    return { value: id, label: `(${offset}) ${part("long")} (${id})`, minutes };
  });
  return (zoneCache = withOffset.sort((x, y) => x.minutes - y.minutes || x.value.localeCompare(y.value)).map(({ value, label }) => ({ value, label })));
}

const SECTIONS: SectionDef[] = [
  {
    id: "personal",
    title: "Personal information",
    icon: User,
    fields: [
      { key: "firstName", label: "First name", required: true },
      { key: "lastName", label: "Last name" },
      { key: "displayName", label: "Display name", placeholder: "How your name appears to others" },
      { key: "gender", label: "Gender", kind: "select", options: () => GENDERS },
      { key: "birthdate", label: "Date of birth", kind: "date" },
    ],
  },
  {
    id: "locale",
    title: "Locale information",
    icon: Globe,
    fields: [
      { key: "language", label: "Language", kind: "select", options: () => LANGUAGES },
      { key: "country", label: "Country", kind: "select", options: countries },
      { key: "zoneinfo", label: "Time zone", kind: "select", options: timeZones, wide: true },
    ],
  },
  {
    id: "address",
    title: "Address information",
    icon: MapPin,
    fields: [
      { key: "address", label: "Address", kind: "textarea", wide: true },
      { key: "phoneNumber", label: "Phone number", inputMode: "tel", placeholder: "+971 4 000 0000" },
      { key: "mobileNumber", label: "Mobile number", inputMode: "tel", placeholder: "+971 50 000 0000" },
      { key: "phoneExtension", label: "Extension", inputMode: "numeric" },
    ],
  },
  {
    id: "work",
    title: "Work information",
    icon: Briefcase,
    fields: [
      { key: "employeeId", label: "Employee ID" },
      { key: "dateOfJoining", label: "Date of joining", kind: "date" },
      { key: "seatingLocation", label: "Seating location" },
      { key: "workLocation", label: "Work location" },
      { key: "reportingTo", label: "Reporting to" },
      { key: "designation", label: "Designation" },
      { key: "department", label: "Department" },
    ],
  },
];

const BUILT_IN = new Set(["firstName", "lastName"]);
const ALL_FIELDS = SECTIONS.flatMap((s) => s.fields);

type Values = Record<string, string>;

function toValues(p: Profile): Values {
  const v: Values = {};
  for (const f of ALL_FIELDS) v[f.key] = BUILT_IN.has(f.key) ? ((p as unknown as Record<string, string | undefined>)[f.key] ?? "") : (p.attributes?.[f.key]?.[0] ?? "");
  return v;
}

function toProfile(p: Profile, v: Values): Profile {
  const attributes = { ...(p.attributes ?? {}) };
  for (const f of ALL_FIELDS) {
    if (BUILT_IN.has(f.key)) continue;
    const value = v[f.key]!.trim();
    if (value) attributes[f.key] = [value];
    else delete attributes[f.key];
  }
  return { ...p, firstName: v.firstName!.trim(), lastName: v.lastName!.trim(), attributes };
}

function display(f: FieldDef, value: string) {
  if (!value) return "-";
  if (f.kind === "select") return f.options!().find((o) => o.value === value)?.label ?? value;
  if (f.kind === "date") {
    const d = new Date(`${value}T00:00:00`);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }
  return value;
}

const control =
  "w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none transition focus-visible:border-[#8765d7] focus-visible:ring-4 focus-visible:ring-[#8765d7]/15";
const primaryBtn = "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50";
const outlineBtn = "inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50";

export function ProfileTab({ onLoadError }: { onLoadError: (message: string) => ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getProfile().then(setProfile, (e) => setLoadError(e instanceof Error ? e.message : "Please try again later."));
  }, []);

  const shown = useMemo(() => (profile ? toValues(profile) : {}), [profile]);

  if (loadError) return <>{onLoadError(loadError)}</>;
  if (!profile) {
    return (
      <div className="flex flex-col gap-6" aria-busy>
        {[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />)}
      </div>
    );
  }

  const fullName = shown.displayName || [shown.firstName, shown.lastName].filter(Boolean).join(" ") || profile.username;
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const valid = (values.firstName ?? "").trim().length > 0;

  const startEdit = () => {
    setValues(shown);
    setError(null);
    setSaved(false);
    setEditing(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = toProfile(profile, values);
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

  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {/* Identity */}
      <section className="overflow-hidden rounded-2xl border border-border bg-white">
        <div className="flex flex-wrap items-center gap-5 bg-[linear-gradient(135deg,#f3effc_0%,#faf8ff_100%)] p-6">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-xl font-semibold text-white shadow-[0_8px_20px_-8px_rgb(91_59_194/0.6)]">
            {initials || <User className="size-7" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-xl font-semibold">{fullName}</p>
            <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="truncate">{profile.email}</span>
              {profile.emailVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                  <BadgeCheck className="size-3.5" aria-hidden /> Verified
                </span>
              )}
            </p>
          </div>
          {!editing && (
            <button type="button" onClick={startEdit} className={primaryBtn}>
              <Pencil className="size-4" aria-hidden /> Edit profile
            </button>
          )}
        </div>
      </section>

      {saved && <p role="status" className="m-0 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Your profile was updated.</p>}

      {SECTIONS.map(({ id, title, icon: Icon, fields }) => (
        <section key={id} aria-labelledby={`sec-${id}`} className="rounded-2xl border border-border bg-white">
          <h2 id={`sec-${id}`} className="m-0 flex items-center gap-2 border-b border-border px-6 py-4 text-xs font-semibold tracking-[0.12em] text-[#5b3bc2] uppercase">
            <Icon className="size-4" aria-hidden /> {title}
          </h2>
          <div className={cn("grid gap-x-10 gap-y-6 p-6 sm:grid-cols-2", !editing && "lg:max-w-4xl")}>
            {fields.map((f) =>
              editing ? (
                <div key={f.key} className={cn("flex flex-col gap-1.5", f.wide && "sm:col-span-2")}>
                  <label htmlFor={`pf-${f.key}`} className="text-sm font-medium">
                    {f.label} {f.required && <span className="text-red-600" aria-hidden>*</span>}
                  </label>
                  <FieldInput f={f} value={values[f.key] ?? ""} onChange={(v) => set(f.key, v)} />
                </div>
              ) : (
                <div key={f.key} className={cn("min-w-0", f.wide && "sm:col-span-2")}>
                  <p className="m-0 text-sm text-muted-foreground">{f.label}</p>
                  <p className="m-0 mt-1.5 text-[15px] break-words whitespace-pre-line">{display(f, shown[f.key] ?? "")}</p>
                </div>
              ),
            )}
          </div>
        </section>
      ))}

      {editing && (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-border bg-white/95 px-5 py-4 shadow-[0_12px_32px_-12px_rgb(16_24_40/0.25)] backdrop-blur">
          {error && <p role="alert" className="m-0 mr-auto rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="button" onClick={() => setEditing(false)} disabled={busy} className={outlineBtn}>Cancel</button>
          <button type="submit" disabled={!valid || busy} className={primaryBtn}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      )}
    </form>
  );
}

function FieldInput({ f, value, onChange }: { f: FieldDef; value: string; onChange: (v: string) => void }) {
  const id = `pf-${f.key}`;
  if (f.kind === "select") {
    return (
      <select id={id} className={control} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Select…</option>
        {f.options!().map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (f.kind === "textarea") {
    return <textarea id={id} className={cn(control, "min-h-24 resize-y")} value={value} onChange={(e) => onChange(e.target.value)} maxLength={500} autoComplete="street-address" />;
  }
  return (
    <input id={id} type={f.kind === "date" ? "date" : f.inputMode === "tel" ? "tel" : "text"} inputMode={f.inputMode} className={control}
      value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} required={f.required} maxLength={f.kind === "date" ? undefined : 100} />
  );
}
