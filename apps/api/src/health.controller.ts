import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  health() {
    return {
      ok: true,
      service: 'ppa-api',
      storage: process.env.STORAGE_MODE ?? 'memory',
      redis: process.env.REDIS_URL ? 'configured' : 'stub',
      ts: new Date().toISOString(),
    };
  }
}
