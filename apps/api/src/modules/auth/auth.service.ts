import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { AuthTokenResponse, DeviceAuthPayload } from '@ppa/shared';
import { MemoryStore } from '../../storage/memory.store';

export interface JwtPayload {
  sub: string;
  platform: 'ios' | 'android';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly store: MemoryStore,
  ) {}

  registerDevice(payload: DeviceAuthPayload): AuthTokenResponse {
    const device = this.store.getOrCreateDevice(
      payload.deviceId,
      payload.platform,
    );
    if (payload.pushToken) {
      device.pushToken = payload.pushToken;
    }
    const accessToken = this.jwt.sign({
      sub: device.deviceId,
      platform: device.platform,
    } satisfies JwtPayload);
    return {
      accessToken,
      expiresIn: 60 * 60 * 24 * 30,
      deviceId: device.deviceId,
    };
  }

  updatePushToken(deviceId: string, pushToken: string): void {
    const device = this.store.devices.get(deviceId);
    if (device) {
      device.pushToken = pushToken;
    }
  }
}
