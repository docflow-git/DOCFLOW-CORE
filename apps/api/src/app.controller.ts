import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from './common/decorators/current-user.decorator';
import type { AuthUser } from './modules/auth/auth.types';
import { UsersService } from './modules/users/users.service';

@Controller({ version: '1' })
export class AppController {
  constructor(private readonly users: UsersService) {}

  /**
   * GET /v1/me (customer tokens). The first call after login or sign-up creates the local profile row
   * (see UsersService.syncFromToken); later calls keep it up to date. `profile` is the stored row.
   * `isOwner`: owns at least one organisation that is not closed (My Dashboard is for owners only; others go to All products).
   * `defaultOrganisationId`: the organisation My Dashboard opens first (null when unset or closed).
   */
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const row = await this.users.syncFromToken(user);
    const owner = row ? await this.users.ownerSummary(row.id) : { isOwner: false, defaultOrganisationId: null };
    return {
      ...user,
      isOwner: owner.isOwner,
      defaultOrganisationId: owner.defaultOrganisationId,
      profile: row && {
        id: row.id,
        email: row.email,
        emailVerified: row.emailVerified,
        firstName: row.firstName,
        lastName: row.lastName,
        locale: row.locale,
        status: row.status,
        lastLoginAt: row.lastLoginAt,
      },
    };
  }

  /**
   * GET /v1/admin/me (admin-realm tokens: platform_admin or support).
   * Everything comes from the verified token (sub, email, name, realm_access.roles). Staff have no table in Core,
   * so there is no DB access here and nothing is stored.
   */
  @Get('admin/me')
  adminMe(@CurrentUser() user: AuthUser) {
    return {
      sub: user.id,
      email: user.email ?? null,
      name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || user.email || user.id,
      roles: user.roles,
    };
  }
}
