import { Module } from "@nestjs/common";
import { OwnerGuard } from "../../common/guards/owner.guard";
import { CheckoutModule } from "../checkout/checkout.module";
import { StripeModule } from "../stripe/stripe.module";
import { BillingAdminController } from "./billing-admin.controller";
import { BillingCoreModule } from "./billing-core.module";
import { BillingController, CatalogueController } from "./billing.controller";
import { OrdersService } from "./orders/orders.service";
import { RefundService } from "./orders/refund.service";

@Module({
  imports: [BillingCoreModule, StripeModule, CheckoutModule],
  controllers: [CatalogueController, BillingController, BillingAdminController],
  providers: [OrdersService, RefundService, OwnerGuard],
})
export class BillingModule {}
