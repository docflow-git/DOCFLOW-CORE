import type { ExtendKcContext } from "keycloakify/login";
import type { KcEnvName, ThemeName } from "../kc.gen";

export type KcContextExtension = {
  themeName: ThemeName;
  properties: Record<KcEnvName, string> & {};
};

/**
 * Values our Keycloak extension (infra/keycloak/extensions/email-otp) adds to pages. Keycloakify reads the page ids
 * below to generate their .ftl files, so a page id listed here must stay a string key.
 */
export type KcContextExtensionPerPage = {
  // Set by the registration step "docflow-invite-email" when the request had a login_hint (product invite).
  "register.ftl": {
    inviteEmail?: string;
  };
  // Required action VERIFY_EMAIL_OTP: "Enter the code we emailed to ...".
  "login-email-otp.ftl": {
    otpEmail: string;
    otpCodeLength: number;
    /** Seconds until Resend is allowed (0 = now). */
    otpResendIn: number;
    otpResendCooldown: number;
    /** The address came from an invite: it cannot be changed here. */
    otpFromInvite: boolean;
    otpCanChangeEmail: boolean;
    /** Re-open the "use a different email" box after a validation error. */
    otpChangingEmail?: boolean;
  };
};

export type KcContext = ExtendKcContext<KcContextExtension, KcContextExtensionPerPage>;
