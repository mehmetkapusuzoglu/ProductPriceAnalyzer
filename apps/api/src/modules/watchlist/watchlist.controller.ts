import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AddProductByUrlRequest, SourceId, TrackedProduct } from '@ppa/shared';
import type { Request } from 'express';
import { DeviceAuthGuard } from '../auth/device-auth.guard';
import { WatchlistService } from './watchlist.service';

@Controller('watchlist')
@UseGuards(DeviceAuthGuard)
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  private deviceId(req: Request): string {
    return (req as Request & { deviceId?: string }).deviceId ?? 'demo-device';
  }

  @Get()
  list(
    @Req() req: Request,
    @Query('belowInitial') belowInitial?: string,
    @Query('targetHit') targetHit?: string,
    @Query('sourceId') sourceId?: SourceId,
  ): TrackedProduct[] {
    return this.watchlist.list(this.deviceId(req), {
      belowInitial: belowInitial === 'true' || belowInitial === '1',
      targetHit: targetHit === 'true' || targetHit === '1',
      sourceId,
    });
  }

  @Get('deals')
  deals(@Req() req: Request): TrackedProduct[] {
    return this.watchlist.deals(this.deviceId(req));
  }

  @Post()
  add(
    @Req() req: Request,
    @Body() body: AddProductByUrlRequest,
  ): Promise<TrackedProduct> {
    return this.watchlist.add(this.deviceId(req), body);
  }

  @Delete(':productId')
  remove(
    @Req() req: Request,
    @Param('productId') productId: string,
  ): { ok: true } {
    return this.watchlist.remove(this.deviceId(req), productId);
  }
}
