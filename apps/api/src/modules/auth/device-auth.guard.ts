import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { JwtPayload } from './auth.service';

@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      // Dev-friendly: allow anonymous with demo device
      (req as Request & { deviceId?: string }).deviceId = 'demo-device';
      return true;
    }
    try {
      const token = header.slice('Bearer '.length);
      const payload = this.jwt.verify<JwtPayload>(token);
      (req as Request & { deviceId?: string }).deviceId = payload.sub;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid device token');
    }
  }
}
