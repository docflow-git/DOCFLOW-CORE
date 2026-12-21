import { Module } from "@nestjs/common";
import { TransactionsModule } from "../transactions/transactions.module";
import { BankTransferService } from "./bank/bank-transfer.service";
import { BillingAccessService } from "./billing-access.service";
import { BillingSettingsService } from "./billing-settings.service";
import { AdminCatalogueService } from "./catalogue/admin-catalogue.service";
import { CatalogueService } from "./catalogue/catalogue.service";
import { CouponsService } from "./coupons/coupons.service";
import { FulfilmentService } from "./orders/fulfilment.service";
import { QuoteService } from "./orders/quote.service";
import { RewardsService } from "./rewards/rewards.service";
import { WalletService } from "./wallet/wallet.service";

/** Billing logic that never talks to Stripe: pricing inputs, coupons, wallet, bank transfer, fulfilment. The Stripe webhook uses FulfilmentService from here. */
@Module({
  imports: [TransactionsModule],
  providers: [BillingSettingsService, BillingAccessService, CatalogueService, AdminCatalogueService, CouponsService, WalletService, FulfilmentService, BankTransferService, QuoteService, RewardsService],
  exports: [BillingSettingsService, BillingAccessService, CatalogueService, AdminCatalogueService, CouponsService, WalletService, FulfilmentService, BankTransferService, QuoteService, RewardsService],
})
export class BillingCoreModule {
  /** Referral and cashback rewards run when an order is paid and are reversed when it is refunded. */
  constructor(fulfilment: FulfilmentService, rewards: RewardsService) { rewards.register(fulfilment); }
}
