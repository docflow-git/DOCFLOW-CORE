"use client";

import { useEffect, useSyncExternalStore } from "react";
import { listMyOrganisations, type MyOrganisation, type OrgRole } from "./account";
import { updateCart, useCart } from "./cart";

export interface OrgOption {
  id: string;
  name: string;
  publicCode: string;
  /** The signed-in user's role in this organisation. */
  role: OrgRole;
  isDefault: boolean;
  products: MyOrganisation["products"];
  /** Second line in the switcher, e.g. "ORG-7K3Q9P · Owner". */
  detail: string;
}

/** MVP: Owner and Member only (an "admin" left in the database reads as Member). */
export const ROLE_LABEL: Record<OrgRole, string> = { owner: "Owner", admin: "Member", member: "Member" };
const ALL_ROLES: OrgRole[] = ["owner", "admin", "member"];

type State = { status: "loading" | "ready" | "error"; orgs: OrgOption[]; error?: string };

/* One shared list per page load: the header, the access check and the pages all read the same request. No sample data:
   when the API fails, the state is "error" and the UI says so. */
let state: State = { status: "loading", orgs: [] };
let pending: Promise<OrgOption[]> | undefined;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

const toOption = (o: MyOrganisation): OrgOption => {
  const role = o.role ?? "owner";
  return { id: o.id, name: o.name, publicCode: o.publicCode, role, isDefault: o.isDefault, products: o.products, detail: `${o.publicCode} · ${ROLE_LABEL[role]}` };
};

/** Every organisation the user belongs to (owner, admin or member), once per page load; `refresh` loads it again. */
export function loadOrganisations(refresh = false): Promise<OrgOption[]> {
  if (refresh || !pending) {
    if (refresh || state.status === "error") set({ status: "loading", orgs: state.orgs });
    pending = listMyOrganisations(ALL_ROLES)
      .then((list) => {
        const orgs = list.map(toOption);
        set({ status: "ready", orgs });
        return orgs;
      })
      .catch((e) => {
        pending = undefined;
        set({ status: "error", orgs: [], error: e instanceof Error ? e.message : "Could not load your organizations" });
        throw e;
      });
  }
  return pending;
}

/** { status, orgs, error, reload }. Starts loading on first use. */
export function useOrganisations() {
  const s = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
    () => state,
  );
  useEffect(() => {
    if (!pending) void loadOrganisations().catch(() => undefined);
  }, []);
  return { ...s, reload: () => void loadOrganisations(true).catch(() => undefined) };
}

/**
 * The organization selected in the header (by id): the one saved in the cart, else the default, else the first. Products,
 * cart, billing, invoices and members follow it. null while loading, on error, or when the user belongs to none.
 */
export function useCurrentOrg(): OrgOption | null {
  const cart = useCart();
  const { orgs } = useOrganisations();
  const current = orgs.find((o) => o.id === cart.orgId) ?? orgs.find((o) => o.isDefault) ?? orgs[0] ?? null;
  useEffect(() => {
    if (current && (cart.orgId !== current.id || cart.org !== current.name)) updateCart((c) => ({ ...c, orgId: current.id, org: current.name }));
  }, [cart.orgId, cart.org, current]);
  return current;
}

/** The selected organization's name ("" until known), for pages that only show it. */
export function useSelectedOrg(): string {
  return useCurrentOrg()?.name ?? "";
}

export const selectOrg = (org: { id: string; name: string }) => updateCart((c) => ({ ...c, orgId: org.id, org: org.name }));

/** "Sample Trading L.L.C" -> "ST". */
export const orgInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
