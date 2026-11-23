import {
  extractProductPreviewFromHtml,
  hostMatchesAllowlist,
  tryMoney,
  type ExtractedProductPreview,
  type FetchedPrice,
  type ProductRef,
  type ResolveInput,
  type ResolvedProduct,
  type SourceId,
} from '@ppa/shared';
import type { SourceAdapter } from './source-adapter';

export abstract class BaseSourceAdapter implements SourceAdapter {
  abstract readonly sourceId: SourceId;

  canHandle(url: string): boolean {
    try {
      const host = new URL(url).hostname;
      return hostMatchesAllowlist(host) === this.sourceId;
    } catch {
      return false;
    }
  }

  abstract resolveProduct(input: ResolveInput): Promise<ResolvedProduct>;
  abstract fetchPrice(ref: ProductRef): Promise<FetchedPrice>;

  protected extractExternalId(url: string, patterns: RegExp[]): string {
    for (const re of patterns) {
      const m = url.match(re);
      if (m?.[1]) return m[1];
    }
    return Buffer.from(url).toString('base64url').slice(0, 16);
  }

  protected stubPrice(seed: string, base: number): FetchedPrice {
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    const jitter = ((hash % 200) - 100) / 10;
    const amount = Math.max(50, Math.round((base + jitter) * 100) / 100);
    const dropPct = ((base - amount) / base) * 100;
    const isAnomaly = dropPct > 40;
    return {
      price: tryMoney(amount),
      sellerName: `${this.sourceId} stub seller`,
      capturedAt: new Date().toISOString(),
      isAnomaly,
      anomalyNote: isAnomaly
        ? `dropPercent ${dropPct.toFixed(1)}% exceeds threshold — second validation pending`
        : undefined,
    };
  }

  /** Shared HTML fetch + extract used by shop adapters (HB, Teknosa, …). */
  protected async fetchHtmlPreview(
    url: string,
  ): Promise<ExtractedProductPreview | null> {
    try {
      const parsed = new URL(url);
      const referer = /hepsiburada\.com/i.test(parsed.hostname)
        ? 'https://www.hepsiburada.com/'
        : `${parsed.origin}/`;
      const res = await fetch(url, {
        headers: {
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'tr-TR,tr;q=0.9',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
          Referer: referer,
          'Cache-Control': 'no-cache',
        },
        signal: AbortSignal.timeout(15_000),
        redirect: 'follow',
      });
      if (!res.ok) return null;
      const html = await res.text();
      if (
        /attention required|just a moment|cf-browser-verification|challenge-platform|access denied|captcha/i.test(
          html,
        )
      ) {
        return null;
      }
      return extractProductPreviewFromHtml(html, res.url || url);
    } catch {
      return null;
    }
  }
}
