import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import type { PricePoint } from '@ppa/shared';
import { DeviceAuthGuard } from '../auth/device-auth.guard';
import { PricesService } from './prices.service';

@Controller('prices')
@UseGuards(DeviceAuthGuard)
export class PricesController {
  constructor(private readonly prices: PricesService) {}

  @Get(':productId')
  history(
    @Param('productId') productId: string,
    @Query('hours') hours?: string,
  ): PricePoint[] {
    const range = hours ? Number(hours) : 24;
    return this.prices.getHistory(productId, Number.isFinite(range) ? range : 24);
  }
}
