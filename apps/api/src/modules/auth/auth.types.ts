/** Which Keycloak realm issued the token. */
export type AuthRealm = "customer" | "admin";

export interface AuthUser {
  /** Keycloak `sub`. For customers it is stored in users.keycloak_sub; users.id is a separate generated uuid. */
  id: string;
  realm: AuthRealm;
  email?: string;
  emailVerified?: boolean;
  /** `locale` claim, if the realm sends one ('en' | 'ar'). */
  locale?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  /** Authorized party (`azp`): the Keycloak client the token was issued to, e.g. a service client such as kyb-api. */
  azp?: string;
  /** Realm roles. Only the admin realm has roles (platform_admin, support); customers have none. */
  roles: string[];
}
