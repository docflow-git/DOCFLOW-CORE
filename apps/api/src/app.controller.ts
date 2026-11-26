import { Controller, Get, Req } from '@nestjs/common';
import { Public } from '@docflow/auth';
import type { HealthResponse } from '@docflow/shared';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  health(): HealthResponse {
    return { service: 'api', status: 'ok', time: new Date().toISOString() };
  }

  @Get('me')
  me(@Req() req: { user: unknown }) {
    return req.user;
  }
}
