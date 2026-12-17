import { registerAs } from "@nestjs/config";

export default registerAs("staff", () => {
  const baseUrl = (process.env.KEYCLOAK_URL ?? "http://localhost:8080").replace(/\/$/, "");
  return {
    baseUrl,
    realm: process.env.KEYCLOAK_ADMIN_REALM ?? "docflow-admin",
    clientId: process.env.KEYCLOAK_ADMIN_CLIENT_ID ?? "core-admin-api",
    clientSecret: process.env.KEYCLOAK_ADMIN_CLIENT_SECRET as string,
    /** The Keycloak client invited staff sign in to, and where they land after setting a password. */
    loginClientId: "core-admin",
    adminUrl: (process.env.CORE_ADMIN_URL ?? "http://localhost:5180").replace(/\/$/, ""),
    inviteLifespanSeconds: Number(process.env.STAFF_INVITE_TTL_SECONDS ?? 72 * 3600), // 72 h (audit A1)
  };
});
