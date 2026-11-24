import { dropPercent, type TrackedProduct } from '@ppa/shared';

export type TargetGap = {
  product: TrackedProduct;
  /** How far above target (0 = at/below). */
  gapAmount: number;
  /** 0–1 progress toward target from initial (1 = hit). */
  progress: number;
};

export function totalSavings(products: TrackedProduct[]): number {
  return products.reduce((sum, p) => {
    const d = p.initialPrice.amount - p.currentPrice.amount;
    return sum + (d > 0 ? d : 0);
  }, 0);
}

export function todayDrops(products: TrackedProduct[], now = new Date()): TrackedProduct[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const startMs = start.getTime();
  return products.filter((p) => {
    if (p.currentPrice.amount >= p.initialPrice.amount) return false;
    if (!p.lastCheckedAt) return true;
    return Date.parse(p.lastCheckedAt) >= startMs;
  });
}

/** Products with a target, sorted by closest to hitting it. */
export function closestToTarget(products: TrackedProduct[], limit = 3): TargetGap[] {
  const rows: TargetGap[] = [];
  for (const p of products) {
    if (!p.targetPrice || p.targetPrice.amount <= 0) continue;
    const target = p.targetPrice.amount;
    const current = p.currentPrice.amount;
    const initial = p.initialPrice.amount;
    const gapAmount = Math.max(0, current - target);
    const span = Math.max(initial - target, 1);
    const progress = Math.min(1, Math.max(0, (initial - current) / span));
    rows.push({ product: p, gapAmount, progress });
  }
  rows.sort((a, b) => a.gapAmount - b.gapAmount || b.progress - a.progress);
  return rows.slice(0, limit);
}

export function dropLabel(product: TrackedProduct): string {
  const pct = dropPercent(product.initialPrice, product.currentPrice);
  return `${pct > 0 ? '↓' : '↑'} %${Math.abs(pct).toFixed(1)}`;
}
