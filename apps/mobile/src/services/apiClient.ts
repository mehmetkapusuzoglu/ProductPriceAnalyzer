import {
  mockDealInsight,
  titleFromProductUrl,
  tryMoney,
  type AddProductByUrlRequest,
  type CheckInterval,
  type Money,
  type NotificationPrefs,
  type ProductDetailResponse,
  type TrackedProduct,
} from '@ppa/shared';
import { mmkvGetJson, mmkvKeys, mmkvSetJson, storage } from './mmkv';
import {
  appendLocalPricePoint,
  getLocalProduct,
  readLocalHistory,
  readLocalWatchlist,
  removeLocalProduct,
  upsertLocalProduct,
  writeLocalWatchlist,
} from './localWatchlist';
import { parseProductUrl } from './linking';
import { fetchProductPreview } from './productPreview';
import { clearAlertFlags } from '../features/notifications/alertState';

/**
 * Watchlist CRUD is always device-local (MMKV).
 * Network is only used for product page preview / price scrape when adding.
 */

const PREFS_KEY = 'api.prefs.fallback';

const DEFAULT_PREFS: NotificationPrefs = {
  quietHoursEnabled: true,
  quietStart: '22:00',
  quietEnd: '08:00',
  morningDigest: true,
  notifyOnBelowInitial: true,
  notifyOnTarget: true,
  batterySaver: false,
};

function filterWatchlist(
  items: TrackedProduct[],
  filters?: { belowInitial?: boolean; targetHit?: boolean },
): TrackedProduct[] {
  let next = [...items];
  if (filters?.belowInitial) {
    next = next.filter((p) => p.currentPrice.amount < p.initialPrice.amount);
  }
  if (filters?.targetHit) {
    next = next.filter(
      (p) =>
        p.targetPrice != null && p.currentPrice.amount <= p.targetPrice.amount,
    );
  }
  return next;
}

export const apiClient = {
  getWatchlist(filters?: {
    belowInitial?: boolean;
    targetHit?: boolean;
  }): Promise<TrackedProduct[]> {
    return Promise.resolve(filterWatchlist(readLocalWatchlist(), filters));
  },

  getDeals(): Promise<TrackedProduct[]> {
    return Promise.resolve(
      readLocalWatchlist().filter(
        (p) => p.currentPrice.amount < p.initialPrice.amount,
      ),
    );
  },

  getProductDetail(id: string): Promise<ProductDetailResponse> {
    const product = getLocalProduct(id);
    if (!product) {
      return Promise.reject(new Error('Product not found'));
    }
    return Promise.resolve({
      product,
      insight: mockDealInsight(product),
      history: readLocalHistory(id),
    });
  },

  async addByUrl(body: AddProductByUrlRequest): Promise<TrackedProduct> {
    const parsed = parseProductUrl(body.url);
    const sourceId = parsed?.sourceId ?? 'other';
    const productUrl = parsed?.url ?? body.url;

    let priceAmount = body.initialPrice?.amount;
    let title = body.title?.trim() || undefined;
    let imageUrl = body.imageUrl;
    let sellerName = body.sellerName;

    if (priceAmount == null || priceAmount <= 0 || !title) {
      const preview = await fetchProductPreview(productUrl);
      priceAmount =
        priceAmount && priceAmount > 0 ? priceAmount : preview?.price?.amount;
      title = title ?? preview?.title;
      imageUrl = imageUrl ?? preview?.imageUrl;
      sellerName = sellerName ?? preview?.sellerName;
    }

    title = title ?? titleFromProductUrl(productUrl);

    if (priceAmount == null || priceAmount <= 0) {
      throw new Error(
        'PRICE_FETCH_FAILED: Ürün fiyatı sayfadan okunamadı. Bağlantıyı kontrol edip tekrar deneyin.',
      );
    }

    const price = tryMoney(priceAmount);
    const now = new Date().toISOString();
    const product: TrackedProduct = {
      id: `local_${Date.now()}`,
      sourceId,
      externalId: `ext_${Date.now()}`,
      title: title ?? `Ürün (${parsed?.host ?? sourceId})`,
      imageUrl,
      productUrl,
      sellerName: sellerName ?? parsed?.host ?? 'Diğer',
      initialPrice: price,
      currentPrice: price,
      targetPrice: body.targetPrice,
      checkInterval: body.checkInterval ?? '3h',
      lastCheckedAt: now,
      createdAt: now,
    };

    const list = readLocalWatchlist();
    writeLocalWatchlist([product, ...list]);
    appendLocalPricePoint(product, now);
    return product;
  },

  removeFromWatchlist(productId: string): Promise<{ ok: true }> {
    removeLocalProduct(productId);
    clearAlertFlags(productId);
    return Promise.resolve({ ok: true });
  },

  updateTarget(id: string, targetPrice: Money | null): Promise<TrackedProduct> {
    const product = getLocalProduct(id);
    if (!product) return Promise.reject(new Error('Product not found'));
    const next: TrackedProduct = {
      ...product,
      targetPrice: targetPrice ?? undefined,
    };
    upsertLocalProduct(next);
    clearAlertFlags(id);
    return Promise.resolve(next);
  },

  updateInterval(
    id: string,
    checkInterval: CheckInterval,
  ): Promise<TrackedProduct> {
    const product = getLocalProduct(id);
    if (!product) return Promise.reject(new Error('Product not found'));
    const next: TrackedProduct = {
      ...product,
      checkInterval,
    };
    upsertLocalProduct(next);
    return Promise.resolve(next);
  },

  getPrefs(): Promise<NotificationPrefs> {
    return Promise.resolve(mmkvGetJson(PREFS_KEY, DEFAULT_PREFS));
  },

  updatePrefs(prefs: Partial<NotificationPrefs>): Promise<NotificationPrefs> {
    const prev = mmkvGetJson<NotificationPrefs>(PREFS_KEY, DEFAULT_PREFS);
    const next = { ...prev, ...prefs };
    mmkvSetJson(PREFS_KEY, next);
    return Promise.resolve(next);
  },

  registerDevice(
    deviceId: string,
    platform: 'ios' | 'android',
    _pushToken?: string,
  ) {
    const accessToken = `local_${deviceId}`;
    storage.set(mmkvKeys.authToken, accessToken);
    storage.set(mmkvKeys.deviceId, deviceId);
    return Promise.resolve({ accessToken, deviceId, platform });
  },
};
