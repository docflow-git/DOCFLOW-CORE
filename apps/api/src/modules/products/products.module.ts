import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Product } from "./product.entity";
import { PublicProductsController } from "./public-products.controller";
import { ProductLogosService } from "./product-logos.service";
import { ProductsController } from "./products.controller";
import { ProductsService } from "./products.service";
import { StoreProductsController } from "./store-products.controller";

@Module({
  imports: [TypeOrmModule.forFeature([Product])],
  controllers: [ProductsController, PublicProductsController, StoreProductsController],
  providers: [ProductsService, ProductLogosService],
})
export class ProductsModule {}
