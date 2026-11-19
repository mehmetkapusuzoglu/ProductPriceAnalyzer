import { Injectable, NotFoundException } from '@nestjs/common';
import type { FetchedPrice, PricePoint } from '@ppa/shared';
import { tryMoney } from '@ppa/shared';
import { v4 as uuidv4 } from 'uuid';
import { MemoryStore } from '../../storage/memory.store';

@Injectable()
export class PricesService {
  constructor(private readonly store: MemoryStore) {}

  getHistory(productId: string, rangeHours = 24): PricePoint[] {
    if (!this.store.products.has(productId)) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    const all = this.store.history.get(productId) ?? [];
    const cutoff = Date.now() - rangeHours * 60 * 60 * 1000;
    return all.filter((p) => new Date(p.capturedAt).getTime() >= cutoff);
  }

  appendPrice(productId: string, fetched: FetchedPrice): PricePoint {
    const product = this.store.products.get(productId);
    if (!product) throw new NotFoundException(`Product ${productId} not found`);

    const point: PricePoint = {
      id: uuidv4(),
      productId,
      capturedAt: fetched.capturedAt,
      price: tryMoney(fetched.price.amount),
      sellerName: fetched.sellerName,
      isAnomaly: fetched.isAnomaly,
      anomalyNote: fetched.anomalyNote,
    };
    const list = this.store.history.get(productId) ?? [];
    list.push(point);
    this.store.history.set(productId, list);

    if (!fetched.isAnomaly) {
      product.currentPrice = point.price;
      if (fetched.sellerName) product.sellerName = fetched.sellerName;
    }
    product.lastCheckedAt = fetched.capturedAt;
    this.store.products.set(productId, product);
    return point;
  }
}
