import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { DataSource } from "typeorm";
import stripeConfig from "../../config/stripe.config";
import { StorageService } from "../storage/storage.service";
import { StripeQueueService } from "./stripe-queue.service";
import { StripeReceiptService } from "./stripe-receipt.service";
import { StripeWebhookService } from "./stripe-webhook.service";
import { StripeWorker } from "./stripe-worker.service";
import { StripeModule } from "./stripe.module";
import { SubscriptionReconcilerService } from "./subscription-reconciler.service";
import { SubscriptionSyncService } from "./subscription-sync.service";

/** Stands in for TypeOrmModule's global DataSource, so the test needs no database. forFeature() only asks it for entity metadata and repositories. */
const fakeDataSource = { entityMetadatas: [], options: { type: "postgres" }, getRepository: () => ({}) };
@Global()
@Module({ providers: [{ provide: DataSource, useValue: fakeDataSource }], exports: [DataSource] })
class FakeDatabaseModule {}
/** StorageModule is global in the app; bank-transfer receipts need it. */
@Global()
@Module({ providers: [{ provide: StorageService, useValue: {} }], exports: [StorageService] })
class FakeStorageModule {}

describe("StripeModule wiring", () => {
  it("resolves every provider (a missing provider would stop the API at boot)", async () => {
    process.env.QUEUES_DISABLED = "true"; // the worker must not start listening during the test
    // The mail module refuses to start without Azure settings. These are dummies: creating the client connects nowhere and sends nothing.
    process.env.AZURE_EMAIL_CONNECTION_STRING = "endpoint=https://test.communication.azure.com/;accesskey=dummy";
    process.env.AZURE_EMAIL_SENDER_ADDRESS = "test@example.com";
    const mod = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [stripeConfig] }), FakeDatabaseModule, FakeStorageModule, StripeModule],
    }).compile();
    try {
      for (const token of [StripeWebhookService, StripeReceiptService, SubscriptionSyncService, SubscriptionReconcilerService, StripeQueueService, StripeWorker]) {
        assert.ok(mod.get(token), `${token.name} is not provided`);
      }
    } finally {
      await mod.close();
    }
  });
});
