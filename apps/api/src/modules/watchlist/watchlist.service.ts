import { Injectable } from '@nestjs/common';
import {
  isBelowInitial,
  isTargetHit,
  type AddProductByUrlRequest,
  type SourceId,
  type TrackedProduct,
} from '@ppa/shared';
import { MemoryStore } from '../../storage/memory.store';
import { ProductsService } from '../products/products.service';

export interface WatchlistQuery {
  belowInitial?: boolean;
  targetHit?: boolean;
  sourceId?: SourceId;
}

@Injectable()
export class WatchlistService {
  constructor(
    private readonly store: MemoryStore,
    private readonly products: ProductsService,
  ) {}

  list(deviceId: string, query: WatchlistQuery = {}): TrackedProduct[] {
    const ids = this.store.ensureDeviceWatchlist(deviceId);
    let items = [...ids]
      .map((id) => this.store.products.get(id))
      .filter((p): p is TrackedProduct => Boolean(p));

    if (query.sourceId) {
      items = items.filter((p) => p.sourceId === query.sourceId);
    }
    if (query.belowInitial) {
      items = items.filter(isBelowInitial);
    }
    if (query.targetHit) {
      items = items.filter(isTargetHit);
    }
    return items.sort(
      (a, b) =>
        new Date(b.lastCheckedAt ?? b.createdAt).getTime() -
        new Date(a.lastCheckedAt ?? a.createdAt).getTime(),
    );
  }

  deals(deviceId: string): TrackedProduct[] {
    return this.list(deviceId, { belowInitial: true });
  }

  add(deviceId: string, dto: AddProductByUrlRequest): Promise<TrackedProduct> {
    return this.products.addByUrl(deviceId, dto);
  }

  remove(deviceId: string, productId: string): { ok: true } {
    this.store.ensureDeviceWatchlist(deviceId).delete(productId);
    return { ok: true };
  }
}
