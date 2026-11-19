import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  mockDealInsight,
  titleFromProductUrl,
  tryMoney,
  type AddProductByUrlRequest,
  type CheckInterval,
  type ProductDetailResponse,
  type TrackedProduct,
} from '@ppa/shared';
import { v4 as uuidv4 } from 'uuid';
import { MemoryStore } from '../../storage/memory.store';
import { AdapterRegistry } from '../adapters/adapter.registry';

@Injectable()
export class ProductsService {
  constructor(
    private readonly store: MemoryStore,
    private readonly adapters: AdapterRegistry,
  ) {}

  getById(id: string): TrackedProduct {
    const product = this.store.products.get(id);
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  getDetail(id: string): ProductDetailResponse {
    const product = this.getById(id);
    return {
      product,
      insight: mockDealInsight(product),
      history: this.store.history.get(id) ?? [],
    };
  }

  async addByUrl(
    deviceId: string,
    dto: AddProductByUrlRequest,
  ): Promise<TrackedProduct> {
    const adapter = this.adapters.findForUrl(dto.url);
    if (!adapter) {
      throw new BadRequestException('Geçersiz ürün URL’si');
    }
    const resolved = await adapter.resolveProduct({ url: dto.url });
    const id = `prod_${resolved.sourceId}_${resolved.externalId}`;
    const existing = this.store.products.get(id);
    if (existing) {
      this.store.ensureDeviceWatchlist(deviceId).add(id);
      return existing;
    }
    const interval: CheckInterval = dto.checkInterval ?? '3h';
    const price =
      dto.initialPrice && dto.initialPrice.amount > 0
        ? dto.initialPrice
        : resolved.price.amount > 0
          ? resolved.price
          : tryMoney(0);
    if (price.amount <= 0) {
      throw new BadRequestException(
        'Ürün fiyatı okunamadı. Lütfen initialPrice gönderin.',
      );
    }
    const product: TrackedProduct = {
      id,
      sourceId: resolved.sourceId,
      externalId: resolved.externalId,
      title:
        dto.title?.trim() ||
        resolved.title ||
        titleFromProductUrl(resolved.productUrl) ||
        `Ürün ${resolved.externalId}`,
      imageUrl: dto.imageUrl ?? resolved.imageUrl,
      productUrl: resolved.productUrl,
      sellerName: dto.sellerName ?? resolved.sellerName,
      initialPrice: price,
      currentPrice: price,
      targetPrice: dto.targetPrice,
      checkInterval: interval,
      lastCheckedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    this.store.products.set(id, product);
    this.store.history.set(id, [
      {
        id: uuidv4(),
        productId: id,
        capturedAt: new Date().toISOString(),
        price: tryMoney(resolved.price.amount),
        sellerName: resolved.sellerName,
      },
    ]);
    this.store.ensureDeviceWatchlist(deviceId).add(id);
    return product;
  }

  updateTarget(
    id: string,
    targetPrice: { amount: number; currency: 'TRY' } | null,
  ): TrackedProduct {
    const product = this.getById(id);
    product.targetPrice = targetPrice ?? undefined;
    this.store.products.set(id, product);
    return product;
  }

  updateInterval(id: string, checkInterval: CheckInterval): TrackedProduct {
    const product = this.getById(id);
    product.checkInterval = checkInterval;
    this.store.products.set(id, product);
    return product;
  }
}
