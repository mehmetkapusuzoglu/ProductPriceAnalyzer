import type {
  DealInsight,
  NotificationPrefs,
  PricePoint,
  TrackedProduct,
} from './index';

function tryMoney(amount: number): { amount: number; currency: 'TRY' } {
  return { amount: Math.round(amount * 100) / 100, currency: 'TRY' };
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  quietHoursEnabled: true,
  quietStart: '22:00',
  quietEnd: '08:00',
  morningDigest: true,
  notifyOnBelowInitial: true,
  notifyOnTarget: true,
  batterySaver: false,
};

export const MOCK_PRODUCTS: TrackedProduct[] = [
  {
    id: 'prod_ty_airpods',
    sourceId: 'trendyol',
    externalId: 'ty-74839201',
    title: 'Apple AirPods Pro 2. Nesil USB-C',
    imageUrl: 'https://cdn.example.com/airpods.jpg',
    productUrl:
      'https://www.trendyol.com/apple/airpods-pro-2-nesil-usb-c-p-74839201',
    sellerName: 'Apple Türkiye',
    initialPrice: tryMoney(8999),
    currentPrice: tryMoney(7499),
    targetPrice: tryMoney(7200),
    checkInterval: '3h',
    lastCheckedAt: new Date().toISOString(),
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'prod_hb_dyson',
    sourceId: 'hepsiburada',
    externalId: 'hb-HBCV000012',
    title: 'Dyson V15 Detect Absolute',
    imageUrl: 'https://cdn.example.com/dyson.jpg',
    productUrl:
      'https://www.hepsiburada.com/dyson-v15-detect-absolute-p-HBCV000012',
    sellerName: 'Dyson TR',
    initialPrice: tryMoney(32999),
    currentPrice: tryMoney(31499),
    targetPrice: tryMoney(29999),
    checkInterval: '6h',
    lastCheckedAt: new Date().toISOString(),
    createdAt: '2026-11-05T14:30:00.000Z',
  },
  {
    id: 'prod_amz_kindle',
    sourceId: 'amazon_tr',
    externalId: 'B0EXAMPLE',
    title: 'Kindle Paperwhite 16GB',
    imageUrl: 'https://cdn.example.com/kindle.jpg',
    productUrl: 'https://www.amazon.com.tr/dp/B0EXAMPLE',
    sellerName: 'Amazon.com.tr',
    initialPrice: tryMoney(4999),
    currentPrice: tryMoney(5299),
    checkInterval: '24h',
    lastCheckedAt: new Date().toISOString(),
    createdAt: '2026-10-20T09:00:00.000Z',
  },
  {
    id: 'prod_n11_watch',
    sourceId: 'n11',
    externalId: 'n11-554433',
    title: 'Samsung Galaxy Watch 7 40mm',
    imageUrl: 'https://cdn.example.com/watch7.jpg',
    productUrl: 'https://www.n11.com/urun/samsung-galaxy-watch-7-554433',
    sellerName: 'Samsung Store',
    initialPrice: tryMoney(11999),
    currentPrice: tryMoney(9999),
    targetPrice: tryMoney(9500),
    checkInterval: '1h',
    lastCheckedAt: new Date().toISOString(),
    createdAt: '2026-11-10T18:00:00.000Z',
  },
];

function buildIntradayHistory(
  productId: string,
  base: number,
  hours = 24,
): PricePoint[] {
  const points: PricePoint[] = [];
  const now = Date.now();
  for (let i = hours - 1; i >= 0; i -= 1) {
    const drift = Math.sin(i / 3) * (base * 0.015) + (Math.random() - 0.45) * 40;
    const amount = Math.max(100, Math.round((base + drift) * 100) / 100);
    points.push({
      id: `${productId}_pt_${i}`,
      productId,
      capturedAt: new Date(now - i * 60 * 60 * 1000).toISOString(),
      price: tryMoney(amount),
      sellerName: 'Mock Seller',
    });
  }
  return points;
}

export const MOCK_HISTORY: Record<string, PricePoint[]> = Object.fromEntries(
  MOCK_PRODUCTS.map((p) => [
    p.id,
    buildIntradayHistory(p.id, p.currentPrice.amount),
  ]),
);

export function mockDealInsight(product: TrackedProduct): DealInsight {
  const vs7 =
    ((product.currentPrice.amount - product.initialPrice.amount) /
      product.initialPrice.amount) *
    100;
  const vs30 = vs7 * 0.85;
  const vs90 = vs7 * 0.7;
  let label: DealInsight['label'] = 'near_avg';
  if (vs7 <= -12) label = 'real_deal';
  else if (vs7 >= 5) label = 'expensive';
  return {
    vsAvg7dPct: Math.round(vs7 * 10) / 10,
    vsAvg30dPct: Math.round(vs30 * 10) / 10,
    vsAvg90dPct: Math.round(vs90 * 10) / 10,
    label,
    suggestedTarget: tryMoney(product.currentPrice.amount * 0.92),
  };
}
