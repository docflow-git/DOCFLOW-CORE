import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import redisConfig from "../../config/redis.config";
import { BillingCoreModule } from "../billing/billing-core.module";
import { MailModule } from "../mail/mail.module";
import { TransactionsModule } from "../transactions/transactions.module";
import { StripeQueueService } from "./stripe-queue.service";
import { StripeReceiptService } from "./stripe-receipt.service";
import { StripeWebhookController } from "./stripe-webhook.controller";
import { StripeWebhookService } from "./stripe-webhook.service";
import { StripeWorker } from "./stripe-worker.service";
import { StripeService } from "./stripe.service";
import { SubscriptionReconcilerService } from "./subscription-reconciler.service";
import { SubscriptionSyncService } from "./subscription-sync.service";

@Module({
  imports: [ConfigModule.forFeature(redisConfig), MailModule, TransactionsModule, BillingCoreModule],
  controllers: [StripeWebhookController],
  providers: [StripeService, StripeWebhookService, StripeReceiptService, SubscriptionSyncService, SubscriptionReconcilerService, StripeQueueService, StripeWorker],
  exports: [StripeService, SubscriptionSyncService],
})
export class StripeModule {}
