import {
  extractProductPreviewFromHtml,
  titleFromProductUrl,
  type ExtractedProductPreview,
} from '@ppa/shared';

export type { ExtractedProductPreview };

function browserHeaders(productUrl: string): Record<string, string> {
  let referer = 'https://www.google.com/';
  try {
    referer = `${new URL(productUrl).origin}/`;
  } catch {
    // ignore
  }
  return {
    Accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    'Upgrade-Insecure-Requests': '1',
    Referer: referer,
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  };
}

/**
 * Fast path: plain fetch + HTML extract.
 * On many shop sites (esp. Hepsiburada) Android fetch is blocked — use WebView scraper as fallback.
 */
export async function fetchProductPreview(
  productUrl: string,
): Promise<ExtractedProductPreview | null> {
  const slugTitle = titleFromProductUrl(productUrl);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const res = await fetch(productUrl, {
      signal: controller.signal,
      headers: browserHeaders(productUrl),
    });
    clearTimeout(timer);
    if (!res.ok) {
      return slugTitle ? { title: slugTitle } : null;
    }
    const html = await res.text();
    if (
      /attention required|just a moment|cf-browser-verification|challenge-platform|access denied/i.test(
        html,
      )
    ) {
      return slugTitle ? { title: slugTitle } : null;
    }
    const preview = extractProductPreviewFromHtml(html, res.url || productUrl);
    const title = preview.title ?? slugTitle;
    if (!preview.price && !title) return null;
    return { ...preview, title };
  } catch (e) {
    console.warn('[productPreview] fetch failed', e);
    return slugTitle ? { title: slugTitle } : null;
  }
}

export function mergePreview(
  primary: ExtractedProductPreview | null | undefined,
  secondary: ExtractedProductPreview | null | undefined,
  pageUrl?: string,
): ExtractedProductPreview | null {
  const slug = pageUrl ? titleFromProductUrl(pageUrl) : undefined;
  const title = primary?.title ?? secondary?.title ?? slug;
  const price = primary?.price ?? secondary?.price;
  const imageUrl = primary?.imageUrl ?? secondary?.imageUrl;
  const sellerName = primary?.sellerName ?? secondary?.sellerName;
  if (!title && !price) return null;
  return { title, price, imageUrl, sellerName };
}
