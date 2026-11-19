import {
  MOCK_HISTORY,
  MOCK_PRODUCTS,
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
import { mmkvGetJson, mmkvKeys, storage } from './mmkv';
import { parseProductUrl } from './linking';
import { fetchProductPreview } from './productPreview';

const API_BASE = storage.getString('api.baseUrl') ?? 'http://10.0.2.2:3000/api';

type Query = Record<string, string | boolean | undefined>;

async function request<T>(
  path: string,
  init?: RequestInit & { query?: Query },
): Promise<T> {
  const url = new URL(`${API_BASE}${path}`);
  if (init?.query) {
    for (const [k, v] of Object.entries(init.query)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
  }
  const token = storage.getString(mmkvKeys.authToken);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(url.toString(), { ...init, headers });
    if (!res.ok) {
      throw new Error(`API ${res.status}`);
    }
    return (await res.json()) as T;
  } catch {
    return mockFallback<T>(path, init);
  }
}

/** Offline-friendly path — still tries live HTML price extraction. */
async function mockFallback<T>(
  path: string,
  init?: RequestInit & { query?: Query },
): Promise<T> {
  const local = getLocalWatchlist();

  if (path === '/watchlist' && (!init?.method || init.method === 'GET')) {
    let items = [...local];
    if (init?.query?.belowInitial === true || init?.query?.belowInitial === 'true') {
      items = items.filter((p) => p.currentPrice.amount < p.initialPrice.amount);
    }
    if (init?.query?.targetHit === true || init?.query?.targetHit === 'true') {
      items = items.filter(
        (p) =>
          p.targetPrice != null &&
          p.currentPrice.amount <= p.targetPrice.amount,
      );
    }
    return items as T;
  }

  if (path === '/watchlist/deals') {
    return local.filter(
      (p) => p.currentPrice.amount < p.initialPrice.amount,
    ) as T;
  }

  if (path === '/watchlist' && init?.method === 'POST') {
    const body = JSON.parse(String(init.body)) as AddProductByUrlRequest;
    const parsed = parseProductUrl(body.url);
    const sourceId = parsed?.sourceId ?? 'other';
    const productUrl = parsed?.url ?? body.url;

    let priceAmount = body.initialPrice?.amount;
    let title = body.title?.trim() || undefined;
    let imageUrl = body.imageUrl;
    let sellerName = body.sellerName;

    // Always try live preview for missing title / price / image.
    if (priceAmount == null || priceAmount <= 0 || !title || !imageUrl) {
      const preview = await fetchProductPreview(productUrl);
      priceAmount = priceAmount && priceAmount > 0 ? priceAmount : preview?.price?.amount;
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
      lastCheckedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    const next = [product, ...local];
    setLocalWatchlist(next);
    return product as T;
  }

  const deleteMatch = path.match(/^\/watchlist\/([^/]+)$/);
  if (deleteMatch && init?.method === 'DELETE') {
    const id = decodeURIComponent(deleteMatch[1]!);
    setLocalWatchlist(local.filter((p) => p.id !== id));
    return { ok: true } as T;
  }

  const detailMatch = path.match(/^\/products\/([^/]+)$/);
  if (detailMatch) {
    const product =
      local.find((p) => p.id === detailMatch[1]) ??
      MOCK_PRODUCTS.find((p) => p.id === detailMatch[1]);
    if (!product) throw new Error('Product not found');
    const detail: ProductDetailResponse = {
      product,
      insight: mockDealInsight(product),
      history: MOCK_HISTORY[product.id] ?? [],
    };
    return detail as T;
  }

  if (path === '/notifications/prefs') {
    return mmkvGetJson('api.prefs.fallback', {
      quietHoursEnabled: true,
      quietStart: '22:00',
      quietEnd: '08:00',
      morningDigest: true,
      notifyOnBelowInitial: true,
      notifyOnTarget: true,
      batterySaver: false,
    } satisfies NotificationPrefs) as T;
  }

  throw new Error(`No mock for ${path}`);
}

const LOCAL_KEY = 'mock.watchlist.v1';

function getLocalWatchlist(): TrackedProduct[] {
  return mmkvGetJson(LOCAL_KEY, MOCK_PRODUCTS);
}

function setLocalWatchlist(items: TrackedProduct[]): void {
  storage.set(LOCAL_KEY, JSON.stringify(items));
}

export const apiClient = {
  getWatchlist(filters?: {
    belowInitial?: boolean;
    targetHit?: boolean;
  }): Promise<TrackedProduct[]> {
    return request('/watchlist', { query: filters });
  },
  getDeals(): Promise<TrackedProduct[]> {
    return request('/watchlist/deals');
  },
  getProductDetail(id: string): Promise<ProductDetailResponse> {
    return request(`/products/${id}`);
  },
  addByUrl(body: AddProductByUrlRequest): Promise<TrackedProduct> {
    return request('/watchlist', { method: 'POST', body: JSON.stringify(body) });
  },
  removeFromWatchlist(productId: string): Promise<{ ok: true }> {
    return request(`/watchlist/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  },
  updateTarget(id: string, targetPrice: Money | null): Promise<TrackedProduct> {
    return request(`/products/${id}/target`, {
      method: 'PATCH',
      body: JSON.stringify({ targetPrice }),
    });
  },
  updateInterval(id: string, checkInterval: CheckInterval): Promise<TrackedProduct> {
    return request(`/products/${id}/interval`, {
      method: 'PATCH',
      body: JSON.stringify({ checkInterval }),
    });
  },
  getPrefs(): Promise<NotificationPrefs> {
    return request('/notifications/prefs');
  },
  updatePrefs(prefs: Partial<NotificationPrefs>): Promise<NotificationPrefs> {
    return request('/notifications/prefs', {
      method: 'PATCH',
      body: JSON.stringify({ prefs }),
    });
  },
  registerDevice(deviceId: string, platform: 'ios' | 'android', pushToken?: string) {
    return request<{ accessToken: string; deviceId: string }>('/auth/device', {
      method: 'POST',
      body: JSON.stringify({ deviceId, platform, pushToken }),
    }).then((res) => {
      storage.set(mmkvKeys.authToken, res.accessToken);
      storage.set(mmkvKeys.deviceId, res.deviceId);
      return res;
    });
  },
};
