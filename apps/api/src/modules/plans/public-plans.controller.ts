import { Controller, Get, Param } from "@nestjs/common";
import { Public } from "../../common/decorators/public.decorator";
import { PlansService } from "./plans.service";

/**
 * Plans a visitor may buy, per product. No token needed (same as the public product catalogue).
 * Only active, public plans, and only the fields the store shows.
 */
@Controller({ path: "products/:code/plans", version: "1" })
@Public()
export class PublicPlansController {
  constructor(private readonly plans: PlansService) {}

  /** GET /v1/products/kyb/plans */
  @Get()
  list(@Param("code") code: string) {
    return this.plans.listPublic(code);
  }
}
