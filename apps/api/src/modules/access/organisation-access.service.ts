import { Injectable } from "@nestjs/common";
import { accessEndsAt, accessStatus, type AccessStatus } from "./access-status";
import { OrganisationAccessRepository, type OwnedOrganisationRow } from "./organisation-access.repository";

export interface SubscriptionAccess {
  status: AccessStatus;
  planId: string | null;
  planName: string | null;
  /** NULL = unlimited. */
  maxUsers: number | null;
  endsAt: Date | null;
}

/** GET /v1/organisations/:id/access?product=kyb */
export interface OrganisationAccess {
  /** The organisation exists and is not closed. Organisations are shared: this does not depend on the product. */
  exists: boolean;
  product: string;
  /** Core users.id of the owner (the same id by-sub returns). null when exists is false. */
  ownerUserId: string | null;
  /** "suspended" organisations exist but get subscription status "none" until support lifts the suspension. */
  organisationStatus: "active" | "suspended" | null;
  subscription: SubscriptionAccess;
}

export interface OwnedOrganisation {
  id: string;
  publicCode: string;
  name: string;
  status: string;
  createdAt: Date;
  /** Every product this organisation has started, with its access status. */
  products: { code: string; name: string; status: AccessStatus; endsAt: Date | null }[];
  /** Only when a product was asked for: that product's status ("none" when not started). */
  subscriptionStatus?: AccessStatus;
}

const NONE: SubscriptionAccess = { status: "none", planId: null, planName: null, maxUsers: null, endsAt: null };

@Injectable()
export class OrganisationAccessService {
  constructor(private readonly repo: OrganisationAccessRepository) {}

  async access(orgId: string, product: string, now = new Date()): Promise<OrganisationAccess> {
    const row = await this.repo.find(orgId, product);
    if (!row || row.orgStatus === "closed") return { exists: false, product, ownerUserId: null, organisationStatus: null, subscription: { ...NONE } };

    const base = { exists: true, product, ownerUserId: row.ownerUserId, organisationStatus: row.orgStatus };
    // A suspended organisation keeps its subscription row but gets no access (same rule as entitlements).
    if (row.orgStatus !== "active" || !row.status) return { ...base, subscription: { ...NONE } };

    return {
      ...base,
      subscription: {
        status: accessStatus(row.status, row.trialEnd, now),
        planId: row.planId,
        planName: row.planName,
        maxUsers: row.maxUsers,
        endsAt: accessEndsAt(row.status, row.trialEnd, row.currentPeriodEnd),
      },
    };
  }

  /** The organisations a user owns, each with the access status of every product it started (and of `product`, if given). */
  async listOwned(userId: string, product?: string, now = new Date()): Promise<OwnedOrganisation[]> {
    const rows = await this.repo.listOwned(userId);
    return rows.map((o) => toOwned(o, product, now));
  }

  /** The organisations where the user is an active member with one of `roles` (same shape, plus `role`). */
  async listByMembership(userId: string, roles: string[], product?: string, opts: { requireProduct?: boolean } = {}, now = new Date()) {
    const rows = await this.repo.listByMembership(userId, roles, opts.requireProduct ? product : undefined);
    return rows.map((o) => ({ ...toOwned(o, product, now), role: o.role }));
  }
}

export function toOwned(o: OwnedOrganisationRow, product: string | undefined, now = new Date()): OwnedOrganisation {
  const products = o.products.map((p) => ({
    code: p.code,
    name: p.name,
    status: accessStatus(p.status, p.trialEnd, now),
    endsAt: ((d) => (d ? new Date(d) : null))(p.status === "trialing" ? p.trialEnd : p.currentPeriodEnd),
  }));
  const view: OwnedOrganisation = { id: o.id, publicCode: o.publicCode, name: o.name, status: o.status, createdAt: o.createdAt, products };
  if (product) view.subscriptionStatus = o.status === "active" ? (products.find((p) => p.code === product)?.status ?? "none") : "none";
  return view;
}
