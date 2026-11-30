import { Controller, Get, Header, Param, StreamableFile } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { SkipResponseTransform } from "../../common/decorators/response-message.decorator";
import { ProductLogosService } from "./product-logos.service";
import { ProductsService } from "./products.service";

/**
 * Public catalogue for the marketing website. No token needed.
 * Only returns what a visitor may see: active and coming-soon products, and no internal fields
 * (internal API URL, Keycloak client id, feature schema).
 */
@Controller({ path: "products", version: "1" })
@Public()
export class PublicProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly logos: ProductLogosService,
  ) {}

  /** GET /v1/products */
  @Get()
  list() {
    return this.products.listPublic();
  }

  /** GET /v1/products/logos/:name — product logo image (the storage container itself can stay private). */
  @Get("logos/:name")
  @SkipResponseTransform()
  // helmet sets same-origin by default, which would stop the website (another origin) from showing the image.
  @Header("Cross-Origin-Resource-Policy", "cross-origin")
  @Header("Cache-Control", "public, max-age=31536000, immutable")
  @Header("X-Content-Type-Options", "nosniff")
  async logo(@Param("name") name: string) {
    const { body, contentType } = await this.logos.read(name);
    return new StreamableFile(body, { type: contentType });
  }
}
