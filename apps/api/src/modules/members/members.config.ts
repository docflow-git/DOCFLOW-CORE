import { registerAs } from "@nestjs/config";

/**
 * Organisation members (Core is the source of truth for who belongs to which organisation).
 *  - MEMBER_INVITE_TTL_DAYS: how long an invitation link works (default 7).
 *  - MY_DOCFLOW_URL: where the invitation link points (My DocFlow, /invite/accept#token=...).
 *  - MY_DOCFLOW_CLIENT_ID: My DocFlow's Keycloak client (docflow realm), for the set-password email sent from the invitation page.
 */
export default registerAs("members", () => {
  const days = Number(process.env.MEMBER_INVITE_TTL_DAYS ?? 7);
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error(`MEMBER_INVITE_TTL_DAYS must be 1-30, got "${process.env.MEMBER_INVITE_TTL_DAYS}"`);
  return {
    inviteTtlDays: days,
    myDocflowUrl: (process.env.MY_DOCFLOW_URL ?? "http://localhost:3003").replace(/\/+$/, ""),
    myDocflowClientId: process.env.MY_DOCFLOW_CLIENT_ID?.trim() || "core-store",
  };
});
