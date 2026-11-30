import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

const url = z.string().trim().max(500).regex(/^https?:\/\/\S+$/, "Must start with http:// or https://");
const optionalUrl = url.nullable().optional();
const optionalText = z.string().trim().max(120).nullable().optional().transform((v) => (v ? v : null));

const fields = {
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(160),
  category: z.enum(["compliance", "finance", "sales", "operations"]),
  appUrl: url,
  internalApiUrl: optionalUrl,
  iconUrl: optionalUrl,
  keycloakClientId: optionalText,
  status: z.enum(["active", "coming_soon", "retired"]),
  sortOrder: z.number().int().min(0).max(10000),
  defaultTrialDays: z.number().int().min(0).max(90),
  requiresVerifiedTrn: z.boolean(),
};

export class CreateProductDto extends ZodDto(
  z.object({
    code: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,30}$/, "Lowercase letters, digits and _ only (2-31 chars, starts with a letter)"),
    ...fields,
    status: fields.status.default("coming_soon"),
    sortOrder: fields.sortOrder.default(100),
    defaultTrialDays: fields.defaultTrialDays.default(0),
    requiresVerifiedTrn: fields.requiresVerifiedTrn.default(false),
  }),
) {}

export class UpdateProductDto extends ZodDto(
  z.object(fields).partial().refine((v) => Object.keys(v).length > 0, "Send at least one field to change"),
) {}
