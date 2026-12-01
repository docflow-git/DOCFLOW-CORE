import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

/**
 * `customerId` = the organisation that pays (organisations.id), the same id as in the store URL .../customer-id/:customerId/...
 * The caller must own that organisation. The store sends only ids: the amount always comes from the `plans` table, never from the browser.
 */
export class CreateCheckoutSessionDto extends ZodDto(
  z.object({
    planId: z.string().uuid(),
    customerId: z.string().uuid(),
  }),
) {}
