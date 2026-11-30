import { Body, Controller, Get, HttpCode, Param, Patch, Post, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { LOGO_MAX_BYTES, ProductLogosService } from "./product-logos.service";
import { CreateProductDto, UpdateProductDto } from "./products.dto";
import { ProductsService } from "./products.service";

/** /v1/admin/products — reading: platform_admin + support; create/update: platform_admin. No delete: retire instead. */
@Controller({ path: "admin/products", version: "1" })
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly logos: ProductLogosService,
  ) {}

  /** POST /v1/admin/products/logo (multipart, field "file", PNG/JPG/WebP up to 1 MB) -> { url } to send as iconUrl. */
  @Post("logo")
  @HttpCode(200)
  @Roles("platform_admin")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: LOGO_MAX_BYTES, files: 1 } }))
  uploadLogo(@UploadedFile() file?: Express.Multer.File) {
    return this.logos.upload(file);
  }

  @Get()
  list() {
    return this.products.list();
  }

  @Get(":code")
  get(@Param("code") code: string) {
    return this.products.get(code);
  }

  @Post()
  @Roles("platform_admin")
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateProductDto) {
    return this.products.create(actor, dto);
  }

  @Patch(":code")
  @Roles("platform_admin")
  update(@CurrentUser() actor: AuthUser, @Param("code") code: string, @Body() dto: UpdateProductDto) {
    return this.products.update(actor, code, dto);
  }
}
