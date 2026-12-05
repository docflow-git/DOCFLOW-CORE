import { registerAs } from "@nestjs/config";

/** Keycloak admin API access for the customer realm (docflow), as the service client core-api. */
export default registerAs("keycloakCustomer", () => ({
  baseUrl: (process.env.KEYCLOAK_URL ?? "http://localhost:8080").replace(/\/$/, ""),
  realm: process.env.KEYCLOAK_CUSTOMER_REALM ?? "docflow",
  clientId: process.env.KEYCLOAK_CUSTOMER_CLIENT_ID ?? "core-api",
  clientSecret: process.env.KEYCLOAK_CUSTOMER_CLIENT_SECRET ?? process.env.CORE_API_SECRET,
}));
