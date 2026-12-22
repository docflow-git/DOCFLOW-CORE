import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { GLOBAL_GUARDS } from './app.guards';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import stripeConfig from './config/stripe.config';
import storageConfig from './config/storage.config';
import rateLimitConfig from './config/rate-limit.config';
import organisationConfig from './config/organisation.config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { StripeModule } from './modules/stripe/stripe.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { PlansModule } from './modules/plans/plans.module';
import { ProductsModule } from './modules/products/products.module';
import { StorageModule } from './modules/storage/storage.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { AccessModule } from './modules/access/access.module';
import { EntitlementsModule } from './modules/entitlements/entitlements.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { StaffModule } from './modules/staff/staff.module';
import { UsersModule } from './modules/users/users.module';
import { OrganisationsModule } from './modules/organisations/organisations.module';
import { EmailOutboxModule } from './modules/email-outbox/email-outbox.module';
import { MembersModule } from './modules/members/members.module';
import { BillingModule } from './modules/billing/billing.module';
import { BillingSubscriptionsModule } from './modules/billing/subscriptions/billing-subscriptions.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, rateLimitConfig, storageConfig, stripeConfig, organisationConfig],
      envFilePath: '.env',
    }),
    DatabaseModule,
    RedisModule,
    HealthModule,
    UsersModule,
    OrganisationsModule,
    MembersModule,
    BillingModule,
    BillingSubscriptionsModule,
    AuthModule,
    StorageModule,
    StaffModule,
    ProductsModule,
    PlansModule,
    StripeModule,
    CheckoutModule,
    SubscriptionsModule,
    AccessModule,
    EntitlementsModule,
    AuditLogModule,
    TransactionsModule,
    EmailOutboxModule,
  ],
  controllers: [AppController],
  providers: [
    ...GLOBAL_GUARDS,
  ],
})
export class AppModule {}
