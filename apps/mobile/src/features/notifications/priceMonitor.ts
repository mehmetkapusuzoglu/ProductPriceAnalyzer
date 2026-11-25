import {
  CHECK_INTERVAL_HOURS,
  checkIntervalMs,
  effectiveInterval,
  isBelowInitial,
  isQuietHours,
  isTargetHit,
  tryMoney,
  type CheckInterval,
  type NotificationPrefs,
  type TrackedProduct,
} from '@ppa/shared';
import { fetchProductPreview } from '../../services/productPreview';
import {
  appendLocalPricePoint,
  readLocalWatchlist,
  writeLocalWatchlist,
} from '../../services/localWatchlist';
import { usePrefsStore } from '../../store/prefsStore';
import { patchAlertFlags, readAlertState } from './alertState';
import { displayPriceAlert } from './localAlerts';
import { scheduleNextPriceCheckTick } from './priceCheckScheduler';

export type PriceMonitorResult = {
  checked: number;
  updated: number;
  notified: number;
  nextDueAt: number | null;
};

function prefsNow(): NotificationPrefs {
  return usePrefsStore.getState().notificationPrefs;
}

function dueAt(product: TrackedProduct, interval: CheckInterval): number {
  const last = product.lastCheckedAt
    ? Date.parse(product.lastCheckedAt)
    : 0;
  return last + checkIntervalMs(interval);
}

export function nextDueTimestamp(
  products: TrackedProduct[],
  prefs: NotificationPrefs,
  now = Date.now(),
): number | null {
  let soonest: number | null = null;
  for (const p of products) {
    const interval = effectiveInterval(p.checkInterval, prefs.batterySaver);
    const due = dueAt(p, interval);
    if (soonest == null || due < soonest) soonest = due;
  }
  if (soonest == null) return null;
  // Never schedule more than 24h out; never sooner than 60s from now.
  const capped = Math.min(soonest, now + 24 * 60 * 60 * 1000);
  return Math.max(capped, now + 60_000);
}

async function refreshProductPrice(
  product: TrackedProduct,
): Promise<TrackedProduct | null> {
  try {
    const preview = await fetchProductPreview(product.productUrl);
    const amount = preview?.price?.amount;
    if (amount == null || amount <= 0) {
      return {
        ...product,
        lastCheckedAt: new Date().toISOString(),
        title: preview?.title?.trim() || product.title,
        imageUrl: preview?.imageUrl ?? product.imageUrl,
        sellerName: preview?.sellerName ?? product.sellerName,
      };
    }
    return {
      ...product,
      currentPrice: tryMoney(amount),
      lastCheckedAt: new Date().toISOString(),
      title: preview?.title?.trim() || product.title,
      imageUrl: preview?.imageUrl ?? product.imageUrl,
      sellerName: preview?.sellerName ?? product.sellerName,
    };
  } catch (e) {
    console.warn('[priceMonitor] fetch failed', product.id, e);
    return {
      ...product,
      lastCheckedAt: new Date().toISOString(),
    };
  }
}

async function maybeNotify(
  product: TrackedProduct,
  prefs: NotificationPrefs,
): Promise<number> {
  if (isQuietHours(prefs)) return 0;

  const flags = readAlertState()[product.id] ?? {};
  let notified = 0;

  // Re-arm latches when condition clears
  if (product.targetPrice && !isTargetHit(product) && flags.targetLatched) {
    patchAlertFlags(product.id, { targetLatched: false });
  }
  if (!isBelowInitial(product) && flags.belowInitialLatched) {
    patchAlertFlags(product.id, { belowInitialLatched: false });
  }

  const fresh = readAlertState()[product.id] ?? {};

  if (prefs.notifyOnTarget && isTargetHit(product) && !fresh.targetLatched) {
    await displayPriceAlert({
      kind: 'TARGET_HIT',
      productId: product.id,
      title: 'Hedef fiyata ulaşıldı',
      body: `${product.title} hedefiniz olan ${product.targetPrice!.amount.toLocaleString('tr-TR')} TL veya altına indi (${product.currentPrice.amount.toLocaleString('tr-TR')} TL)`,
    });
    patchAlertFlags(product.id, { targetLatched: true });
    notified += 1;
  }

  if (
    prefs.notifyOnBelowInitial &&
    isBelowInitial(product) &&
    !fresh.belowInitialLatched
  ) {
    await displayPriceAlert({
      kind: 'BELOW_INITIAL',
      productId: product.id,
      title: 'İlk fiyatın altına düştü',
      body: `${product.title} şu an ${product.currentPrice.amount.toLocaleString('tr-TR')} TL`,
    });
    patchAlertFlags(product.id, { belowInitialLatched: true });
    notified += 1;
  }

  return notified;
}

/**
 * Checks watchlist products whose interval elapsed, updates prices, fires local alerts.
 * Safe to call from foreground, AppState resume, or Notifee background tick.
 */
export async function runPriceMonitorCycle(
  opts: { forceAll?: boolean } = {},
): Promise<PriceMonitorResult> {
  const prefs = prefsNow();
  const list = readLocalWatchlist();
  const now = Date.now();
  let checked = 0;
  let updated = 0;
  let notified = 0;

  const next: TrackedProduct[] = [];
  for (const product of list) {
    const interval = effectiveInterval(product.checkInterval, prefs.batterySaver);
    const isDue = opts.forceAll || now >= dueAt(product, interval);
    if (!isDue) {
      next.push(product);
      continue;
    }

    checked += 1;
    const refreshed = await refreshProductPrice(product);
    if (!refreshed) {
      next.push(product);
      continue;
    }
    if (refreshed.currentPrice.amount !== product.currentPrice.amount) {
      updated += 1;
      appendLocalPricePoint(refreshed);
    }
    notified += await maybeNotify(refreshed, prefs);
    next.push(refreshed);
  }

  if (checked > 0) {
    writeLocalWatchlist(next);
  }

  const nextDueAt = nextDueTimestamp(next, prefs, Date.now());
  await scheduleNextPriceCheckTick(nextDueAt);

  console.warn('[priceMonitor] cycle', {
    checked,
    updated,
    notified,
    nextDueHours:
      nextDueAt != null
        ? ((nextDueAt - Date.now()) / 3_600_000).toFixed(2)
        : null,
    intervals: list.map((p) => `${p.id}:${CHECK_INTERVAL_HOURS[p.checkInterval]}h`),
  });

  return { checked, updated, notified, nextDueAt };
}
