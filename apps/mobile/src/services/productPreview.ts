import {
  extractHepsiburadaPreviewFromHtml,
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
  let host = '';
  try {
    host = new URL(productUrl).hostname.toLowerCase();
  } catch {
    // ignore
  }
  if (host.includes('hepsiburada.com')) {
    referer = 'https://www.hepsiburada.com/';
  }
  return {
    Accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'tr-TR,tr;q=0.9',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    'Upgrade-Insecure-Requests': '1',
    Referer: referer,
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  };
}

type HmSearchProduct = {
  productName?: string;
  brandName?: string;
  modelImage?: string;
  productImage?: string;
  prices?: Array<{ price?: number; minPrice?: number }>;
};

function hmPreviewFromProduct(
  product: HmSearchProduct | undefined,
): ExtractedProductPreview | null {
  if (!product) return null;
  const amount = product.prices?.[0]?.price ?? product.prices?.[0]?.minPrice;
  const title = product.productName?.trim();
  if (!title && amount == null) return null;
  return {
    title: title || undefined,
    sellerName: product.brandName || 'H&M',
    imageUrl: product.modelImage || product.productImage,
    price:
      typeof amount === 'number' && amount > 0
        ? { amount, currency: 'TRY' }
        : undefined,
  };
}

function hmArticleId(productUrl: string): string | null {
  const fromPath = productUrl.match(/productpage\.(\d{5,})/i)?.[1];
  if (fromPath) return fromPath;
  // Some share links: …/tr_tr/…?article=1361296001
  try {
    const u = new URL(productUrl);
    const q =
      u.searchParams.get('article') ||
      u.searchParams.get('articleId') ||
      u.searchParams.get('productId');
    if (q && /^\d{5,}$/.test(q)) return q;
  } catch {
    // ignore
  }
  return null;
}

/** H&M search-services (no CORS in RN). WebView is an empty Akamai shell — do not use it. */
async function fetchHmSearchPreview(
  productUrl: string,
): Promise<ExtractedProductPreview | null> {
  const articleId = hmArticleId(productUrl);
  if (!articleId) {
    console.warn('[productPreview] H&M: no article id in', productUrl);
    return null;
  }

  // No Origin — some Android RN stacks mishandle cross-origin preflight-like headers.
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    Referer: 'https://www2.hm.com/tr_tr/index.html',
  };

  // byids returns productName + prices; productpage path is often 404.
  const endpoints = [
    `https://api.hm.com/search-services/v1/tr_tr/search/byids?ids=${encodeURIComponent(articleId)}&touchPoint=DESKTOP`,
    `https://api.hm.com/search-services/v1/tr_tr/search/byids?ids=${encodeURIComponent(articleId)}&touchPoint=MOBILE`,
  ];

  for (const endpoint of endpoints) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        console.warn('[productPreview] H&M fetch', articleId, 'try', attempt);
        const res = await fetch(endpoint, {
          signal: controller.signal,
          headers,
          method: 'GET',
        });
        clearTimeout(timer);
        const text = await res.text();
        if (!res.ok) {
          console.warn(
            '[productPreview] H&M API',
            res.status,
            articleId,
            text.slice(0, 80),
          );
          continue;
        }
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          console.warn('[productPreview] H&M API non-JSON', text.slice(0, 80));
          continue;
        }
        const root = json as {
          articles?: { productList?: HmSearchProduct[]; numberOfHits?: number };
          productName?: string;
          brandName?: string;
          modelImage?: string;
          productImage?: string;
          prices?: HmSearchProduct['prices'];
          productList?: HmSearchProduct[];
        };
        const product =
          root.articles?.productList?.[0] ??
          root.productList?.[0] ??
          (root.productName
            ? {
                productName: root.productName,
                brandName: root.brandName,
                modelImage: root.modelImage,
                productImage: root.productImage,
                prices: root.prices,
              }
            : undefined);
        const preview = hmPreviewFromProduct(product);
        if (preview) {
          console.warn('[productPreview] H&M search ok', {
            title: preview.title?.slice(0, 48),
            price: preview.price?.amount,
            articleId,
          });
          return preview;
        }
        console.warn('[productPreview] H&M empty list', {
          articleId,
          hits: root.articles?.numberOfHits,
        });
      } catch (e) {
        console.warn('[productPreview] H&M search failed', articleId, attempt, e);
      }
    }
  }
  return null;
}

/**
 * Fast path: plain fetch + HTML extract.
 * On many shop sites (esp. Hepsiburada) Android fetch is blocked — use WebView scraper as fallback.
 */
export async function fetchProductPreview(
  productUrl: string,
): Promise<ExtractedProductPreview | null> {
  const slugTitle = titleFromProductUrl(productUrl);
  let host = '';
  try {
    host = new URL(productUrl).hostname.toLowerCase();
  } catch {
    // ignore
  }
  const isAmazon = host.includes('amazon.');
  const isHepsiburada = host.includes('hepsiburada.com');
  const isTeknosa = host.includes('teknosa.com');
  const isZara = host.includes('zara.com');
  const isMango = host.includes('mango.com');
  const isHm = host.includes('hm.com');

  // H&M: prefer native search-services (name+price). WebView fills gaps in parallel.
  if (isHm) {
    const hm = await fetchHmSearchPreview(productUrl);
    if (hm?.title || hm?.price) {
      return { ...hm, title: hm.title ?? slugTitle, sellerName: hm.sellerName ?? 'H&M' };
    }
    console.warn('[productPreview] H&M search empty — WebView may still fill');
    return slugTitle ? { title: slugTitle, sellerName: 'H&M' } : null;
  }

  // CF/captcha shops: fail fast; WebView owns price.
  const timeoutMs =
    isAmazon || isHepsiburada || isTeknosa || isZara || isMango || isHm
      ? 5_000
      : 12_000;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(productUrl, {
      signal: controller.signal,
      headers: browserHeaders(productUrl),
    });
    clearTimeout(timer);
    if (!res.ok) {
      return slugTitle ? { title: slugTitle } : null;
    }
    const html = await res.text();
    // Only treat short interstitial / captcha shells as blocked — not full product pages.
    const looksBlocked =
      (html.length < 12_000 &&
        /attention required|just a moment|cf-browser-verification|challenge-platform|cdn-cgi\/challenge|validateCaptcha|api-services-support@amazon\.com|robot check|opfcaptcha/i.test(
          html,
        )) ||
      (isAmazon &&
        html.length < 40_000 &&
        /validateCaptcha|api-services-support@amazon\.com|opfcaptcha/i.test(html)) ||
      (isTeknosa &&
        html.length < 20_000 &&
        /just a moment|challenge-platform|cdn-cgi\/challenge/i.test(html)) ||
      (isZara &&
        html.length < 20_000 &&
        /just a moment|challenge-platform|cdn-cgi\/challenge|Access Denied|denied/i.test(
          html,
        )) ||
      (isHm &&
        html.length < 20_000 &&
        /access denied|edgesuite|just a moment|challenge-platform/i.test(html));
    if (looksBlocked) {
      return slugTitle ? { title: slugTitle } : null;
    }
    const preview = isHepsiburada
      ? extractHepsiburadaPreviewFromHtml(html, res.url || productUrl)
      : extractProductPreviewFromHtml(html, res.url || productUrl);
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
