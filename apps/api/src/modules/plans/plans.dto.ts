import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

/** Money travels as a decimal string ("499.00"), never a float. */
const money = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 499 or 499.00 (max 2 decimals)");
const features = z
  .record(
    z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, "Feature keys are lowercase letters, digits and _"),
    z.union([z.number().int().min(0).max(2_000_000_000), z.boolean()]),
  )
  .refine((f) => Object.keys(f).length <= 50, "At most 50 features");

const editable = {
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).nullable().transform((v) => v || null),
  priceAmount: money,
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/, "3-letter currency code").transform((v) => v.toUpperCase()),
  billingInterval: z.enum(["month", "year"]),
  intervalCount: z.number().int().min(1).max(12),
  vatInclusive: z.boolean(),
  trialDays: z.number().int().min(0).max(90).nullable(),
  features,
  /** Seat limit (plans.seats_included). null = unlimited, otherwise at least 1. */
  maxUsers: z.number().int().min(1, "Max users must be 1 or more (leave it empty for unlimited)").max(100000).nullable(),
  isPublic: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000),
  /** A pre-order plan is shown but can never be charged. */
  isPreorder: z.boolean(),
};

export class CreatePlanDto extends ZodDto(
  z.object({
    productCode: z.string().trim().min(2).max(31),
    code: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,60}$/, "Lowercase letters, digits and _ only (3-61 chars, starts with a letter)"),
    ...editable,
    description: editable.description.optional().transform((v) => v ?? null),
    currency: editable.currency.default("AED"),
    intervalCount: editable.intervalCount.default(1),
    vatInclusive: editable.vatInclusive.default(false),
    trialDays: editable.trialDays.default(null),
    features: editable.features.default({}),
    maxUsers: editable.maxUsers.default(null),
    isPublic: editable.isPublic.default(true),
    sortOrder: editable.sortOrder.default(100),
    isPreorder: editable.isPreorder.default(false),
    /** Groups the monthly and yearly rows of one plan. Default: the code without a _monthly / _yearly ending. */
    planFamilyCode: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,60}$/).optional(),
  }),
) {}

export class UpdatePlanDto extends ZodDto(
  z.object(editable).partial().refine((v) => Object.keys(v).length > 0, "Send at least one field to change"),
) {}
