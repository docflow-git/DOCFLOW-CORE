import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Product } from "./product.entity";
import { PublicProductsController } from "./public-products.controller";
import { ProductLogosService } from "./product-logos.service";
import { ProductsController } from "./products.controller";
import { ProductsService } from "./products.service";

@Module({
  imports: [TypeOrmModule.forFeature([Product])],
  controllers: [ProductsController, PublicProductsController],
  providers: [ProductsService, ProductLogosService],
})
export class ProductsModule {}
