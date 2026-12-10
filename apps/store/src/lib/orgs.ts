"use client";

import { useEffect, useState } from "react";
import { listMyOrganisations } from "./account";
import { updateCart, useCart } from "./cart";

export interface OrgOption {
  name: string;
  /** Second line in the switcher, e.g. "TRN 100123456700003 · Owner". */
  detail: string;
}

/** Design sample, shown until the API answers (or if it fails). */
const SAMPLE_ORGS: OrgOption[] = [
  { name: "Sample Trading L.L.C", detail: "TRN 100123456700003 · Owner" },
  { name: "Sample Holdings L.L.C", detail: "TRN 100987654300003 · Admin" },
  { name: "Sample Retail FZ-LLC", detail: "TRN not added · Billing" },
];

let loaded: Promise<OrgOption[]> | undefined;
const loadOrgs = () =>
  (loaded ??= listMyOrganisations()
    .then((orgs) => (orgs.length > 0 ? orgs.map((o) => ({ name: o.name, detail: `${o.publicCode} · Owner` })) : SAMPLE_ORGS))
    .catch(() => SAMPLE_ORGS));

/** The organizations the user can buy for (loaded once per page load). */
export function useOrganisations(): OrgOption[] {
  const [orgs, setOrgs] = useState<OrgOption[]>(SAMPLE_ORGS);
  useEffect(() => {
    let alive = true;
    void loadOrgs().then((o) => alive && setOrgs(o));
    return () => {
      alive = false;
    };
  }, []);
  return orgs;
}

/** The organization selected in the header. Products, cart, billing and invoices follow it. */
export function useSelectedOrg(): string {
  const cart = useCart();
  const orgs = useOrganisations();
  const name = orgs.some((o) => o.name === cart.org) ? cart.org : orgs[0].name;
  useEffect(() => {
    if (cart.org !== name) updateCart((c) => ({ ...c, org: name }));
  }, [cart.org, name]);
  return name;
}

export const selectOrg = (name: string) => updateCart((c) => ({ ...c, org: name }));

/** "Sample Trading L.L.C" -> "ST". */
export const orgInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
