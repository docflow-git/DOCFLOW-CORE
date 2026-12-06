import { Controller, Get, Header, Param } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { ProductsService } from "./products.service";

/** Public store lookups. No token needed; only safe fields. */
@Controller({ path: "store/products", version: "1" })
@Public()
export class StoreProductsController {
  constructor(private readonly products: ProductsService) {}

  /** GET /v1/store/products/kyb -> { code, name, tagline, freeTrial: { available, days } }. Cached for 5 minutes. */
  @Get(":code")
  @Header("Cache-Control", "public, max-age=300")
  get(@Param("code") code: string) {
    return this.products.getStoreProduct(code);
  }
}
