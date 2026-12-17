import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

export const STAFF_ROLES = ["platform_admin", "support"] as const;

export class InviteStaffDto extends ZodDto(
  z.object({
    email: z.string().trim().toLowerCase().max(254).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address"),
    role: z.enum(STAFF_ROLES),
  }),
) {}

/** POST /v1/admin/staff/:id/reset-mfa: why the authenticator is being reset (kept in the audit log). */
export class ResetStaffMfaDto extends ZodDto(
  z.object({
    reason: z.string().trim().min(10, "Give a reason of at least 10 characters").max(500),
  }),
) {}
