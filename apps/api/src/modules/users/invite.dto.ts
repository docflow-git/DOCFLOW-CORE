import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

const name = z.string().trim().min(1).max(80);

/** POST /v1/internal/users/invite */
export class InviteUserDto extends ZodDto(
  z.object({
    email: z.string().trim().toLowerCase().max(254).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Not an email address"),
    firstName: name,
    lastName: name,
    /** Where the person lands after setting their password. Must be inside the calling product's app_url. */
    redirectUri: z.string().trim().max(2000).url(),
  }),
) {}

export interface InviteUserResult {
  /** Core's users.id (not the Keycloak sub). */
  userId: string;
  /** true when this call created the Keycloak account. */
  isNew: boolean;
  /**
   * true when Keycloak emailed the person a set-password link in this call: a new account, or an invited one that still has
   * no password (a second invite or a resend sends a fresh link). When false, the product sends its own invitation email.
   */
  emailed: boolean;
}
