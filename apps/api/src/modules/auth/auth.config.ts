import { registerAs } from "@nestjs/config";

export default registerAs("auth", () => {
  const baseUrl = (process.env.KEYCLOAK_URL ?? "http://localhost:8080").replace(/\/$/, "");
  const customerRealm = process.env.KEYCLOAK_REALM ?? "docflow";
  const adminRealm = process.env.KEYCLOAK_ADMIN_REALM ?? "docflow-admin";
  return {
    /** Every access token must carry this audience (set by the audience mapper on each client). */
    audience: process.env.KEYCLOAK_AUDIENCE ?? "core-api",
    customer: { realm: customerRealm, issuer: `${baseUrl}/realms/${customerRealm}` },
    admin: { realm: adminRealm, issuer: `${baseUrl}/realms/${adminRealm}` },
    /**
     * Staff MFA. When enforced, /admin/* only accepts docflow-admin tokens whose `acr` is `requiredAcr`: the
     * staff-browser flow issues acr "mfa" only after the TOTP step (acr.loa.map {"pwd":1,"mfa":2}). Off until every
     * staff member has set up TOTP (see infra/keycloak/README.md, "Staff MFA").
     */
    staffMfa: {
      enforced: process.env.STAFF_MFA_ENFORCED === "true",
      requiredAcr: process.env.STAFF_REQUIRED_ACR?.trim() || "mfa",
    },
  };
});
