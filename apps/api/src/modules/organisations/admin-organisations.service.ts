import { Injectable, NotFoundException } from "@nestjs/common";
import type { PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { AdminOrganisationView, OrganisationFilter, OrganisationPage } from "./organisations.dto";
import { OrganisationsRepository, type OrganisationRow } from "./organisations.repository";

export function toAdminView(r: OrganisationRow): AdminOrganisationView {
  return {
    id: r.id,
    publicCode: r.publicCode,
    name: r.name,
    legalName: r.legalName,
    industry: r.industry,
    website: r.website,
    country: r.country,
    phone: r.phone,
    trn: r.trn,
    trnVerified: r.trnVerified,
    owner: { id: r.ownerUserId, email: r.ownerEmail, name: r.ownerName },
    billingEmail: r.billingEmail,
    stripeCustomerId: r.stripeCustomerId,
    signupSource: r.signupSource,
    status: r.status,
    suspendedReason: r.suspendedReason,
    suspendedAt: r.suspendedAt,
    subscriptions: { total: r.subscriptionsTotal, active: r.subscriptionsActive },
    products: r.products,
    firstProduct: r.firstProduct,
    productCodes: r.productCodes ?? [],
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

@Injectable()
export class AdminOrganisationsService {
  constructor(private readonly repo: OrganisationsRepository) {}

  async list(filter: OrganisationFilter, p: PaginationQuery): Promise<OrganisationPage> {
    const { rows, total } = await this.repo.findPage(filter, p.limit, p.offset);
    return { items: rows.map(toAdminView), page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  async get(id: string): Promise<AdminOrganisationView> {
    const row = await this.repo.findById(id);
    if (!row) throw new NotFoundException("Organisation not found");
    return toAdminView(row);
  }
}
