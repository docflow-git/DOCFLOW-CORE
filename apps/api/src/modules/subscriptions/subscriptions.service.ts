import { Injectable, NotFoundException } from "@nestjs/common";
import type { PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { SubscriptionFilter, SubscriptionPage, SubscriptionView } from "./subscriptions.dto";
import { SubscriptionsRepository, type SubscriptionRow } from "./subscriptions.repository";

export function toView(r: SubscriptionRow): SubscriptionView {
  return {
    id: r.id,
    status: r.status,
    organisation: { id: r.orgId, name: r.orgName, publicCode: r.orgCode },
    product: { code: r.productCode, name: r.productName ?? r.productCode },
    plan: { id: r.planId, code: r.planCode, name: r.planName },
    price: { amount: r.priceAmount, currency: r.currency, billingInterval: r.billingInterval, intervalCount: r.intervalCount, vatInclusive: r.vatInclusive },
    quantity: r.quantity,
    features: r.features,
    trialStart: r.trialStart,
    trialEnd: r.trialEnd,
    currentPeriodStart: r.currentPeriodStart,
    currentPeriodEnd: r.currentPeriodEnd,
    cancelAtPeriodEnd: r.cancelAtPeriodEnd,
    canceledAt: r.canceledAt,
    endedAt: r.endedAt,
    graceUntil: r.graceUntil,
    stripeSubscriptionId: r.stripeSubscriptionId,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

@Injectable()
export class SubscriptionsService {
  constructor(private readonly repo: SubscriptionsRepository) {}

  async list(filter: SubscriptionFilter, p: PaginationQuery): Promise<SubscriptionPage> {
    const { rows, total } = await this.repo.findPage(filter, p.limit, p.offset);
    return { items: rows.map(toView), page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  async get(id: string): Promise<SubscriptionView> {
    const row = await this.repo.findById(id);
    if (!row) throw new NotFoundException("Subscription not found");
    return toView(row);
  }
}
