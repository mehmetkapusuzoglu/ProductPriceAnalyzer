import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import type {
  ProductDetailResponse,
  TrackedProduct,
  UpdateIntervalRequest,
  UpdateTargetRequest,
} from '@ppa/shared';
import { DeviceAuthGuard } from '../auth/device-auth.guard';
import { ProductsService } from './products.service';

@Controller('products')
@UseGuards(DeviceAuthGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get(':id')
  detail(@Param('id') id: string): ProductDetailResponse {
    return this.products.getDetail(id);
  }

  @Patch(':id/target')
  target(
    @Param('id') id: string,
    @Body() body: UpdateTargetRequest,
  ): TrackedProduct {
    return this.products.updateTarget(id, body.targetPrice);
  }

  @Patch(':id/interval')
  interval(
    @Param('id') id: string,
    @Body() body: UpdateIntervalRequest,
  ): TrackedProduct {
    return this.products.updateInterval(id, body.checkInterval);
  }
}
