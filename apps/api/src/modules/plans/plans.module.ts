import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Product } from "../products/product.entity";
import { Plan } from "./plan.entity";
import { PublicPlansController } from "./public-plans.controller";
import { PlansController } from "./plans.controller";
import { PlansService } from "./plans.service";

@Module({
  imports: [TypeOrmModule.forFeature([Plan, Product])],
  controllers: [PlansController, PublicPlansController],
  providers: [PlansService],
})
export class PlansModule {}
