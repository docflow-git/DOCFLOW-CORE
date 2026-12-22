import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OwnerGuard } from "../../common/guards/owner.guard";
import { Plan } from "../plans/plan.entity";
import { StripeModule } from "../stripe/stripe.module";
import { UsersModule } from "../users/users.module";
import { CheckoutController } from "./checkout.controller";
import { CheckoutService } from "./checkout.service";
import { IdempotencyService } from "./idempotency.service";

@Module({
  imports: [TypeOrmModule.forFeature([Plan]), StripeModule, UsersModule],
  controllers: [CheckoutController],
  providers: [CheckoutService, IdempotencyService, OwnerGuard],
  exports: [CheckoutService, IdempotencyService],
})
export class CheckoutModule {}
