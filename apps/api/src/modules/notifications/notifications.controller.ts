import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import type { NotificationPrefs, UpdatePrefsRequest } from '@ppa/shared';
import type { Request } from 'express';
import { MemoryStore } from '../../storage/memory.store';
import { DeviceAuthGuard } from '../auth/device-auth.guard';

@Controller('notifications')
@UseGuards(DeviceAuthGuard)
export class NotificationsController {
  constructor(private readonly store: MemoryStore) {}

  private deviceId(req: Request): string {
    return (req as Request & { deviceId?: string }).deviceId ?? 'demo-device';
  }

  @Get('prefs')
  getPrefs(@Req() req: Request): NotificationPrefs {
    return this.store.getOrCreateDevice(this.deviceId(req), 'android').prefs;
  }

  @Patch('prefs')
  updatePrefs(
    @Req() req: Request,
    @Body() body: UpdatePrefsRequest,
  ): NotificationPrefs {
    const device = this.store.getOrCreateDevice(this.deviceId(req), 'android');
    device.prefs = { ...device.prefs, ...body.prefs };
    return device.prefs;
  }
}
