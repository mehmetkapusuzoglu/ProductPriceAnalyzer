import type { PricePoint, TrackedProduct } from '@ppa/shared';
import { mmkvGetJson, mmkvKeys, mmkvSetJson, storage } from './mmkv';

/** Legacy key from earlier mock-backed storage. */
const LEGACY_KEY = 'mock.watchlist.v1';

function historyKey(productId: string): string {
  return `${mmkvKeys.watchlistHistoryPrefix}${productId}`;
}

/**
 * Local MMKV is the source of truth for tracked products.
 * Empty on first launch (no seed mock data).
 */
export function readLocalWatchlist(): TrackedProduct[] {
  const raw = storage.getString(mmkvKeys.watchlist);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as TrackedProduct[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  const legacy = storage.getString(LEGACY_KEY);
  if (legacy) {
    try {
      const parsed = JSON.parse(legacy) as TrackedProduct[];
      const list = Array.isArray(parsed) ? parsed : [];
      writeLocalWatchlist(list);
      storage.delete(LEGACY_KEY);
      return list;
    } catch {
      storage.delete(LEGACY_KEY);
    }
  }

  return [];
}

export function writeLocalWatchlist(items: TrackedProduct[]): void {
  mmkvSetJson(mmkvKeys.watchlist, items);
}

export function getLocalProduct(id: string): TrackedProduct | undefined {
  return readLocalWatchlist().find((p) => p.id === id);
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

export function removeLocalProduct(id: string): TrackedProduct[] {
  const next = readLocalWatchlist().filter((p) => p.id !== id);
  writeLocalWatchlist(next);
  storage.delete(historyKey(id));
  return next;
}

export function readLocalHistory(productId: string): PricePoint[] {
  return mmkvGetJson<PricePoint[]>(historyKey(productId), []);
}

export function writeLocalHistory(
  productId: string,
  points: PricePoint[],
): void {
  mmkvSetJson(historyKey(productId), points);
}

export function appendLocalPricePoint(
  product: TrackedProduct,
  capturedAt = new Date().toISOString(),
): PricePoint[] {
  const point: PricePoint = {
    id: `ph_${product.id}_${Date.now()}`,
    productId: product.id,
    capturedAt,
    price: product.currentPrice,
    sellerName: product.sellerName,
  };
  const prev = readLocalHistory(product.id);
  const last = prev[prev.length - 1];
  // Skip duplicate consecutive prices to keep history lean.
  if (
    last &&
    last.price.amount === point.price.amount &&
    last.sellerName === point.sellerName
  ) {
    return prev;
  }
  const next = [...prev, point].slice(-200);
  writeLocalHistory(product.id, next);
  return next;
}
