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
   */
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const row = await this.users.syncFromToken(user);
    return {
      ...user,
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
