import { Module } from "@nestjs/common";
import { OwnerGuard } from "../../../common/guards/owner.guard";
import { StripeModule } from "../../stripe/stripe.module";
import { BillingCoreModule } from "../billing-core.module";
import { FulfilmentService } from "../orders/fulfilment.service";
import { RenewalScheduler } from "../renewals/renewal.scheduler";
import { RenewalService } from "../renewals/renewal.service";
import { BillingSubscriptionsController } from "./billing-subscriptions.controller";
import { StripeCardChanges } from "./card-changes";
import { SubscriptionsService } from "./subscriptions.service";
import { UsageService } from "./usage.service";

/**
 * Renewals, grace, and customer subscription management. Import it once in AppModule (next to BillingModule).
 * To feed live record / storage usage, provide PRODUCT_USAGE_SOURCE in this module (see usage.service.ts).
 */
@Module({
  imports: [BillingCoreModule, StripeModule],
  controllers: [BillingSubscriptionsController],
  providers: [UsageService, StripeCardChanges, RenewalService, RenewalScheduler, SubscriptionsService, OwnerGuard],
  exports: [RenewalService, SubscriptionsService, UsageService],
})
export class BillingSubscriptionsModule {
  /** Finance approving a bank-transfer upgrade or add-on change applies it to the live subscription. */
  constructor(fulfilment: FulfilmentService, subscriptions: SubscriptionsService) { fulfilment.onChangePaid((m, item, proformaId) => subscriptions.applyChangePayment(m, item as never, proformaId)); }
}
