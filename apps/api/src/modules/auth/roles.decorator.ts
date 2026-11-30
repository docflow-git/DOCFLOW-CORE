import { SetMetadata } from "@nestjs/common";

export const ROLES_KEY = "roles";

/** Admin-realm roles allowed on a route, e.g. @Roles("platform_admin"). Default for /admin: platform_admin or support. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
