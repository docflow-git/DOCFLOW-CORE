import { Controller, Get, Req } from '@nestjs/common';
import { Public, Roles } from '@docflow/auth';
import type { HealthResponse } from '@docflow/shared';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  health(): HealthResponse {
    return { service: 'admin', status: 'ok', time: new Date().toISOString() };
  }

  @Roles('admin')
  @Get('me')
  me(@Req() req: { user: unknown }) {
    return req.user;
  }
}
