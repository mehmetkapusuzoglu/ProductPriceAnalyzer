/** Known marketplaces still auto-tagged; any HTTPS URL may use `other`. */
export type KnownSourceId =
  | 'trendyol'
  | 'hepsiburada'
  | 'amazon_tr'
  | 'n11'
  | 'teknosa';
export type SourceId = KnownSourceId | 'other';

export type CheckInterval = '1h' | '3h' | '6h' | '24h';

export type ThemeMode = 'system' | 'light' | 'dark';

export type DealLabel =
  | 'real_deal'
  | 'near_avg'
  | 'expensive'
  | 'insufficient_data';

export type NotificationRuleKind =
  | 'BELOW_INITIAL'
  | 'TARGET_HIT'
  | 'ANOMALY'
  | 'MORNING_DIGEST';

export type FilterChip = 'belowInitial' | 'targetHit';

/** Optional host hints — not a hard allowlist anymore. */
export const SOURCE_HOST_HINTS: Record<KnownSourceId, readonly string[]> = {
  trendyol: ['trendyol.com', 'www.trendyol.com', 'ty.gl'],
  hepsiburada: ['hepsiburada.com', 'www.hepsiburada.com'],
  amazon_tr: ['amazon.com.tr', 'www.amazon.com.tr', 'amzn.to'],
  n11: ['n11.com', 'www.n11.com'],
  teknosa: ['teknosa.com', 'www.teknosa.com', 'tnsa.co'],
} as const;

/** @deprecated Use SOURCE_HOST_HINTS — kept for older imports. */
export const SOURCE_HOST_ALLOWLIST = SOURCE_HOST_HINTS;

export const ALL_ALLOWED_HOSTS: readonly string[] = Object.values(
  SOURCE_HOST_HINTS,
).flat();

export const CHECK_INTERVAL_HOURS: Record<CheckInterval, number> = {
  '1h': 1,
  '3h': 3,
  '6h': 6,
  '24h': 24,
};

export const BATTERY_SAVER_UPGRADE: Record<CheckInterval, CheckInterval> = {
  '1h': '3h',
  '3h': '6h',
  '6h': '24h',
  '24h': '24h',
};

export interface Money {
  amount: number;
  currency: 'TRY';
}

export interface PricePoint {
  id: string;
  productId: string;
  capturedAt: string;
  price: Money;
  sellerName?: string;
  isAnomaly?: boolean;
  anomalyNote?: string;
}

export interface TrackedProduct {
  id: string;
  sourceId: SourceId;
  externalId: string;
  title: string;
  imageUrl?: string;
  productUrl: string;
  sellerName?: string;
  initialPrice: Money;
  currentPrice: Money;
  targetPrice?: Money;
  checkInterval: CheckInterval;
  lastCheckedAt?: string;
  createdAt: string;
}

export interface DealInsight {
  vsAvg7dPct: number;
  vsAvg30dPct: number;
  vsAvg90dPct: number;
  label: DealLabel;
  suggestedTarget?: Money;
}

export interface NotificationPrefs {
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  morningDigest: boolean;
  notifyOnBelowInitial: boolean;
  notifyOnTarget: boolean;
  batterySaver: boolean;
}

export interface DeviceAuthPayload {
  deviceId: string;
  platform: 'ios' | 'android';
  pushToken?: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  expiresIn: number;
  deviceId: string;
}

export interface AddProductByUrlRequest {
  url: string;
  targetPrice?: Money;
  checkInterval?: CheckInterval;
  /** When page scrape is blocked, client may supply the listing price. */
  initialPrice?: Money;
  title?: string;
  imageUrl?: string;
  sellerName?: string;
}

export interface UpdateTargetRequest {
  targetPrice: Money | null;
}

export interface UpdateIntervalRequest {
  checkInterval: CheckInterval;
}

export interface UpdatePrefsRequest {
  prefs: Partial<NotificationPrefs>;
}

export interface WatchlistFilters {
  belowInitial?: boolean;
  targetHit?: boolean;
  sourceId?: SourceId;
}

export interface ProductDetailResponse {
  product: TrackedProduct;
  insight: DealInsight;
  history: PricePoint[];
}

export interface ResolveInput {
  url: string;
}

export interface ProductRef {
  sourceId: SourceId;
  externalId: string;
  productUrl: string;
}

export interface ResolvedProduct {
  sourceId: SourceId;
  externalId: string;
  title: string;
  imageUrl?: string;
  productUrl: string;
  sellerName?: string;
  price: Money;
}

export interface FetchedPrice {
  price: Money;
  sellerName?: string;
  capturedAt: string;
  isAnomaly?: boolean;
  anomalyNote?: string;
}

export interface PushNotificationPayload {
  kind: NotificationRuleKind;
  productId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export function tryMoney(amount: number): Money {
  return { amount: Math.round(amount * 100) / 100, currency: 'TRY' };
}

export function dropPercent(initial: Money, current: Money): number {
  if (initial.amount <= 0) return 0;
  return ((initial.amount - current.amount) / initial.amount) * 100;
}

export function isBelowInitial(product: TrackedProduct): boolean {
  return product.currentPrice.amount < product.initialPrice.amount;
}

export function isTargetHit(product: TrackedProduct): boolean {
  return (
    product.targetPrice != null &&
    product.currentPrice.amount <= product.targetPrice.amount
  );
}

/** Detect known marketplace from hostname; otherwise `other`. */
export function detectSourceId(hostname: string): SourceId {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  for (const [sourceId, hosts] of Object.entries(SOURCE_HOST_HINTS) as [
    KnownSourceId,
    readonly string[],
  ][]) {
    if (hosts.some((h) => host === h.replace(/^www\./, '') || hostname.toLowerCase() === h)) {
      return sourceId;
    }
  }
  return 'other';
}

/** @deprecated Prefer detectSourceId — returns null only for empty host. */
export function hostMatchesAllowlist(hostname: string): SourceId | null {
  if (!hostname.trim()) return null;
  return detectSourceId(hostname);
}

export function effectiveInterval(
  interval: CheckInterval,
  batterySaver: boolean,
): CheckInterval {
  return batterySaver ? BATTERY_SAVER_UPGRADE[interval] : interval;
}

/** Quiet hours window (supports overnight wrap, e.g. 22:00–08:00). */
export function isQuietHours(
  prefs: Pick<NotificationPrefs, 'quietHoursEnabled' | 'quietStart' | 'quietEnd'>,
  now = new Date(),
): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const parseHm = (value: string): number => {
    const [h, m] = value.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const start = parseHm(prefs.quietStart);
  const end = parseHm(prefs.quietEnd);
  if (start === end) return false;
  if (start < end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
}

export function checkIntervalMs(interval: CheckInterval): number {
  return CHECK_INTERVAL_HOURS[interval] * 60 * 60 * 1000;
}

export {
  DEFAULT_NOTIFICATION_PREFS,
  MOCK_PRODUCTS,
  MOCK_HISTORY,
  mockDealInsight,
} from './mock-data';

export {
  canonicalizeProductUrl,
  extractHepsiburadaPreviewFromHtml,
  extractProductPreviewFromHtml,
  parseTurkishMoney,
  titleFromProductUrl,
  type ExtractedProductPreview,
} from './price-extract';
