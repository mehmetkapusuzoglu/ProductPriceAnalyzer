import { MOCK_PRODUCTS, type TrackedProduct } from '@ppa/shared';
import { mmkvGetJson, storage } from './mmkv';

const LOCAL_KEY = 'mock.watchlist.v1';

export function readLocalWatchlist(): TrackedProduct[] {
  return mmkvGetJson(LOCAL_KEY, MOCK_PRODUCTS);
}

export function writeLocalWatchlist(items: TrackedProduct[]): void {
  storage.set(LOCAL_KEY, JSON.stringify(items));
}

export function upsertLocalProduct(product: TrackedProduct): TrackedProduct[] {
  const list = readLocalWatchlist();
  const idx = list.findIndex((p) => p.id === product.id);
  const next =
    idx >= 0
      ? list.map((p, i) => (i === idx ? product : p))
      : [product, ...list];
  writeLocalWatchlist(next);
  return next;
}
