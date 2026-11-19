import { Body, Controller, Post } from '@nestjs/common';
import type { AuthTokenResponse, DeviceAuthPayload } from '@ppa/shared';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('device')
  register(@Body() body: DeviceAuthPayload): AuthTokenResponse {
    return this.auth.registerDevice(body);
  }

  @Post('push-token')
  pushToken(
    @Body() body: { deviceId: string; pushToken: string },
  ): { ok: true } {
    this.auth.updatePushToken(body.deviceId, body.pushToken);
    return { ok: true };
  }
}
