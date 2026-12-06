import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Skip authentication for a route. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
/** Require at least one of the given realm roles. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
