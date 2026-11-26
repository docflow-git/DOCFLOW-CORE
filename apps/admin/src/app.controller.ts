import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@docflow/shared';

@Controller()
export class AppController {
  @Get('health')
  health(): HealthResponse {
    return { service: 'admin', status: 'ok', time: new Date().toISOString() };
  }
}
