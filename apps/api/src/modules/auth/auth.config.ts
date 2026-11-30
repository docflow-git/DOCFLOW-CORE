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
  };
});
