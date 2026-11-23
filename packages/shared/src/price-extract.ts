export interface ExtractedMoney {
  amount: number;
  currency: 'TRY';
}

export interface ExtractedProductPreview {
  title?: string;
  price?: ExtractedMoney;
  imageUrl?: string;
  sellerName?: string;
}

const BAD_TITLE =
  /attention required|just a moment|access denied|cloudflare|yeni\s*ürün|yeni\s*urun|^\s*ürün\s*$|404|sayfa bulunamad|page not found|captcha/i;

function isUsableTitle(value: string | undefined | null): value is string {
  if (!value) return false;
  const t = value.trim();
  if (t.length < 3) return false;
  if (BAD_TITLE.test(t)) return false;
  return true;
}

function cleanTitle(raw: string): string {
  return decodeHtmlEntities(raw)
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .replace(/\s+Fiyatı(?:\s+ve\s+Özellikleri)?\s*$/i, '')
    .replace(/\s*\|\s*Hepsiburada.*$/i, '')
    .replace(/\s*[-–—]\s*Hepsiburada.*$/i, '')
    .replace(/\s*\|\s*Trendyol.*$/i, '')
    .replace(/\s*\|\s*Teknosa.*$/i, '')
    .replace(/\s*[-–—]\s*Teknosa.*$/i, '')
    .replace(/\s*\|\s*ZARA.*$/i, '')
    .replace(/\s*\|\s*MANGO.*$/i, '')
    .replace(/\s*\|\s*H&M.*$/i, '')
    .replace(/\s*[-–—]\s*(?:ERKEK|KADIN|ÇOCUK|KIZ|ERKEK ÇOCUK)\s*$/i, '')
    .replace(/\s*[-–—]\s*Çocuk\s*$/i, '')
    .replace(/\s*\|\s*N11.*$/i, '')
    .replace(/["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strip tracking junk / accidentally concatenated second URLs.
 * Amazon → https://www.amazon.com.tr/dp/ASIN (ASIN regex, ignores query soup).
 * HB → origin + path without query.
 */
export function canonicalizeProductUrl(pageUrl: string): string {
  // Cut pasted "url1https://url2" before URL() so ASIN/host stay intact.
  let raw = pageUrl.trim();
  const secondScheme = raw.slice(8).search(/https?:\/\//i);
  if (/^https?:\/\//i.test(raw) && secondScheme >= 0) {
    raw = raw.slice(0, 8 + secondScheme);
  }

  const amazonDp = raw.match(
    /(?:\/([^/?#]+))?\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  );
  if (amazonDp?.[2]) {
    const asin = amazonDp[2].toUpperCase();
    const slug = amazonDp[1];
    let host = 'www.amazon.com.tr';
    try {
      host = new URL(raw).hostname || host;
      if (!/amazon\./i.test(host)) host = 'www.amazon.com.tr';
    } catch {
      // keep default
    }
    // Keep slug so titleFromProductUrl still works; drop tracking query.
    if (slug && !/^(dp|gp|product)$/i.test(slug)) {
      return `https://${host}/${slug}/dp/${asin}`;
    }
    return `https://${host}/dp/${asin}`;
  }

  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();

    if (host.includes('hepsiburada.com')) {
      u.search = '';
      u.hash = '';
      return u.toString();
    }

    u.hash = '';
    return u.toString();
  } catch {
    return raw;
  }
}

/** Derive a readable product name from a shop URL slug (Teknosa / Hepsiburada / Amazon / …). */
export function titleFromProductUrl(pageUrl: string): string | undefined {
  try {
    const parts = new URL(pageUrl).pathname
      .split('/')
      .map((p) => decodeURIComponent(p))
      .filter(Boolean);

    // Amazon: /Some-Product-Name/dp/B0XXXXXXX
    const dpIdx = parts.findIndex((p) => /^dp$/i.test(p));
    if (dpIdx > 0) {
      const nameSeg = parts[dpIdx - 1]!;
      if (!/^B0[A-Z0-9]{8}$/i.test(nameSeg) && nameSeg.length > 3) {
        const title = nameSeg
          .split(/[-_+]+/)
          .filter(Boolean)
          .map((w) => {
            if (/^\d+[a-z]?$/i.test(w)) return w.toUpperCase();
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
          })
          .join(' ')
          .trim();
        if (isUsableTitle(title)) return title;
      }
    }

    // Mango: …/cicek-desenli-uzun-anorak/37016723/57/00 — slug before product id
    const mangoIdIdx = parts.findIndex((p) => /^\d{6,}$/.test(p));
    if (
      mangoIdIdx > 0 &&
      /mango\.com/i.test(new URL(pageUrl).hostname)
    ) {
      const nameSeg = parts[mangoIdIdx - 1]!;
      if (nameSeg.length > 2 && !/^\d+$/.test(nameSeg)) {
        const title = nameSeg
          .split(/[-_+]+/)
          .filter(Boolean)
          .map((w) => {
            if (/^\d+[a-z]?$/i.test(w)) return w.toUpperCase();
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
          })
          .join(' ')
          .trim();
        if (isUsableTitle(title)) return title;
      }
    }

    const segment = parts[parts.length - 1] ?? '';
    // Skip bare Amazon ASINs as titles
    if (/^B0[A-Z0-9]{8}$/i.test(segment)) return undefined;
    // Skip trailing size/color codes like Mango /57/00
    if (/^\d{1,4}$/.test(segment)) {
      const beforeId = [...parts]
        .reverse()
        .find((p) => !/^\d+$/.test(p) && p.length > 2);
      if (beforeId) {
        const title = beforeId
          .replace(/\.html?$/i, '')
          .split(/[-_+]+/)
          .filter(Boolean)
          .filter((w) => !/^(p|pm|urun|product|dp)$/i.test(w))
          .map((w) => {
            if (/^\d+[a-z]?$/i.test(w)) return w.toUpperCase();
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
          })
          .join(' ')
          .trim();
        if (isUsableTitle(title)) return title;
      }
    }

    // Hepsiburada: …-pm-HBC000… / …-p-HBCV… ; Teknosa/Trendyol: …-p-123456
    // Zara: …-p06318345.html
    const slug = segment
      .replace(/\.html?$/i, '')
      .replace(/-pm-[a-z0-9]+$/i, '')
      .replace(/-p-[a-z0-9]+$/i, '')
      .replace(/-p\d+$/i, '')
      .replace(/^urun-/i, '');
    if (!slug || slug.length < 3) return undefined;
    const title = slug
      .split(/[-_+]+/)
      .filter(Boolean)
      .filter((w) => !/^(p|pm|urun|product|dp)$/i.test(w))
      .map((w) => {
        if (/^\d+[a-z]?$/i.test(w)) return w.toUpperCase();
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      })
      .join(' ')
      .trim();
    return isUsableTitle(title) ? title : undefined;
  } catch {
    return undefined;
  }
}

/** Parse TR money strings: 21.999,00 | 21.999 | 21999,5 | 21999 | 10228.00 | 24950.00000000 */
export function parseTurkishMoney(raw: string): number | null {
  const cleaned = raw.replace(/\s/g, '').replace(/[₺TL]/gi, '');
  if (!cleaned) return null;

  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  // 21.999 or 1.999.000 (thousand separators, no decimals)
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const n = Number(cleaned.replace(/\./g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  // 10228.00 / 9993.67 / 24950.00000000 (dot decimals)
  if (/^\d+\.\d+$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function asMoney(amount: number): ExtractedMoney {
  return { amount, currency: 'TRY' };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function pickBestPrice(candidates: number[], preferred: number[] = []): number | null {
  const reasonable = candidates.filter((n) => n >= 50 && n <= 5_000_000);
  if (reasonable.length === 0) return null;

  const preferredOk = preferred.filter((n) => n >= 50 && n <= 5_000_000);
  if (preferredOk.length > 0) {
    const freq = new Map<number, number>();
    for (const n of preferredOk) freq.set(n, (freq.get(n) ?? 0) + 1);
    let best = preferredOk[0]!;
    let bestCount = 0;
    for (const [n, c] of freq) {
      if (c > bestCount) {
        best = n;
        bestCount = c;
      }
    }
    return best;
  }

  const freq = new Map<number, number>();
  for (const n of reasonable) freq.set(n, (freq.get(n) ?? 0) + 1);
  let best = reasonable[0]!;
  let bestCount = 0;
  for (const [n, c] of freq) {
    if (c > bestCount || (c === bestCount && n === reasonable[0])) {
      best = n;
      bestCount = c;
    }
  }
  return best;
}

function pushPrice(into: number[], raw: string | number | undefined | null): void {
  if (raw == null) return;
  const n = parseTurkishMoney(String(raw));
  if (n) into.push(n);
}

function walkJsonForPreview(
  node: unknown,
  depth: number,
  into: { title?: string; price?: number; imageUrl?: string },
): void {
  if (!node || depth > 8) return;
  if (Array.isArray(node)) {
    for (const item of node) walkJsonForPreview(item, depth + 1, into);
    return;
  }
  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(obj)) {
    if (
      !into.title &&
      /^(name|productName|product_name|title)$/i.test(key) &&
      typeof value === 'string' &&
      isUsableTitle(cleanTitle(value))
    ) {
      into.title = cleanTitle(value);
    }
    if (
      into.price == null &&
      /^(price|currentPrice|sellingPrice|discountedPrice|finalPrice|priceWithDecimal|listingPrice|valueAmount|priceAmount)$/i.test(
        key,
      )
    ) {
      const n = parseTurkishMoney(String(value));
      if (n) into.price = n;
    }
    if (
      !into.imageUrl &&
      /^(image|imageUrl|imageURL|mediaUrl)$/i.test(key) &&
      typeof value === 'string' &&
      /^https?:\/\//i.test(value)
    ) {
      into.imageUrl = value;
    }
    if (value && typeof value === 'object') {
      walkJsonForPreview(value, depth + 1, into);
    }
  }
}

/** Hepsiburada: embedded JSON first, then known DOM markers in raw HTML. */
export function extractHepsiburadaPreviewFromHtml(
  html: string,
  pageUrl?: string,
): ExtractedProductPreview {
  const found: { title?: string; price?: number; imageUrl?: string } = {};

  const nextData = html.match(
    /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i,
  )?.[1];
  if (nextData) {
    try {
      walkJsonForPreview(JSON.parse(nextData), 0, found);
    } catch {
      // ignore
    }
  }

  const preloaded =
    html.match(
      /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/i,
    )?.[1] ??
    html.match(
      /window\[["']__PRELOADED_STATE__["']\]\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/i,
    )?.[1];
  if (preloaded) {
    try {
      walkJsonForPreview(JSON.parse(preloaded), 0, found);
    } catch {
      // ignore
    }
  }

  for (const block of html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const json = JSON.parse(block[1]!);
      const nodes = Array.isArray(json) ? json : [json];
      for (const node of nodes) {
        const list = Array.isArray(node?.['@graph']) ? node['@graph'] : [node];
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const typed = item as {
            '@type'?: string | string[];
            name?: string;
            image?: string | string[];
            offers?: unknown;
          };
          const type = Array.isArray(typed['@type'])
            ? typed['@type'].join(',')
            : String(typed['@type'] ?? '');
          if (/WebPage|Product/i.test(type) && typeof typed.name === 'string') {
            const cleaned = cleanTitle(typed.name);
            if (!found.title && isUsableTitle(cleaned)) found.title = cleaned;
          }
          if (/Product/i.test(type)) {
            if (typeof typed.image === 'string' && !found.imageUrl) {
              found.imageUrl = typed.image;
            }
            const offers = typed.offers;
            const offerList = Array.isArray(offers)
              ? offers
              : offers
                ? [offers]
                : [];
            for (const offer of offerList) {
              const o = offer as { price?: string | number; lowPrice?: string | number };
              if (found.price == null) {
                const n = parseTurkishMoney(String(o.price ?? o.lowPrice ?? ''));
                if (n) found.price = n;
              }
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // DOM markers in HTML (SPA may still SSR these)
  if (!found.title) {
    const titleDom =
      html.match(
        /<(?:h1)[^>]*(?:id=["']product-name["']|data-test-id=["']title["'])[^>]*>([\s\S]*?)<\/h1>/i,
      )?.[1] ??
      html.match(
        /data-test-id=["']title["'][^>]*>([\s\S]*?)<\//i,
      )?.[1];
    if (titleDom) {
      const cleaned = cleanTitle(titleDom.replace(/<[^>]+>/g, ' '));
      if (isUsableTitle(cleaned)) found.title = cleaned;
    }
  }

  if (found.price == null) {
    // default-price / data-test-id=price = satış; price-current-price often list price
    const priceDom =
      html.match(
        /data-test-id=["']default-price["'][^>]*>([\s\S]*?)<\//i,
      )?.[1] ??
      html.match(
        /data-test-id=["']price["'][^>]*>([\s\S]*?)<\//i,
      )?.[1] ??
      html.match(
        /data-test-id=["']price-current-price["'][^>]*>([\s\S]*?)<\//i,
      )?.[1];
    if (priceDom) {
      const n = parseTurkishMoney(priceDom.replace(/<[^>]+>/g, ' ').trim());
      if (n) found.price = n;
    }
  }

  if (!found.title && pageUrl) {
    found.title = titleFromProductUrl(pageUrl);
  }

  return {
    title: found.title,
    imageUrl: found.imageUrl,
    sellerName: pageUrl ? 'Hepsiburada' : undefined,
    price: found.price != null ? asMoney(found.price) : undefined,
  };
}

/**
 * Best-effort product preview from raw HTML (Hepsiburada, Teknosa, Trendyol, …).
 */
export function extractProductPreviewFromHtml(
  html: string,
  pageUrl?: string,
): ExtractedProductPreview {
  const isHb =
    (pageUrl != null && /hepsiburada\.com/i.test(pageUrl)) ||
    /data-test-id=["']price-current-price["']/i.test(html) ||
    /hepsiburada/i.test(html.slice(0, 2000));

  if (isHb) {
    const hb = extractHepsiburadaPreviewFromHtml(html, pageUrl);
    // If HB path already found both, return early; else fall through to enrich.
    if (hb.price && hb.title) return hb;
    // Continue with generic extract and merge HB wins for missing fields.
    const generic = extractProductPreviewFromHtmlGeneric(html, pageUrl);
    return {
      title: hb.title ?? generic.title,
      price: hb.price ?? generic.price,
      imageUrl: hb.imageUrl ?? generic.imageUrl,
      sellerName: hb.sellerName ?? generic.sellerName ?? 'Hepsiburada',
    };
  }

  return extractProductPreviewFromHtmlGeneric(html, pageUrl);
}

function extractProductPreviewFromHtmlGeneric(
  html: string,
  pageUrl?: string,
): ExtractedProductPreview {
  const prices: number[] = [];
  const preferredPrices: number[] = [];
  let title: string | undefined;
  let imageUrl: string | undefined;
  let sellerName: string | undefined;

  const ldBlocks = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const block of ldBlocks) {
    try {
      const json = JSON.parse(block[1]!);
      const nodes = Array.isArray(json) ? json : [json];
      for (const node of nodes) {
        const list = Array.isArray(node['@graph']) ? node['@graph'] : [node];
        for (const item of list) {
          if (!item || typeof item !== 'object') continue;
          const typed = item as {
            '@type'?: string | string[];
            name?: string;
            image?: string | string[];
            offers?: unknown;
            itemReviewed?: {
              name?: string;
              image?: string | string[];
              brand?: { name?: string };
            };
            brand?: { name?: string };
          };
          const typeRaw = typed['@type'];
          const type = Array.isArray(typeRaw)
            ? typeRaw.join(',')
            : String(typeRaw ?? '');

          // WebPage.name is often the clean product title on Hepsiburada.
          if (/WebPage/i.test(type) && typeof typed.name === 'string' && !title) {
            const cleaned = cleanTitle(typed.name);
            if (isUsableTitle(cleaned)) title = cleaned;
          }

          if (/Product/i.test(type)) {
            if (typeof typed.name === 'string' && !title) {
              const cleaned = cleanTitle(typed.name);
              if (isUsableTitle(cleaned)) title = cleaned;
            }
            if (typeof typed.image === 'string' && !imageUrl) imageUrl = typed.image;
            if (
              Array.isArray(typed.image) &&
              typeof typed.image[0] === 'string' &&
              !imageUrl
            ) {
              imageUrl = typed.image[0];
            }
            if (typeof typed.brand?.name === 'string' && !sellerName) {
              sellerName = typed.brand.name;
            }
            const collectOffers = (offers: unknown) => {
              const offerList = Array.isArray(offers)
                ? offers
                : offers
                  ? [offers]
                  : [];
              for (const offer of offerList) {
                const o = offer as {
                  price?: string | number;
                  lowPrice?: string | number;
                  highPrice?: string | number;
                  seller?: { name?: string };
                };
                pushPrice(preferredPrices, o.price ?? o.lowPrice);
                pushPrice(prices, o.price ?? o.lowPrice);
                if (typeof o.seller?.name === 'string' && !sellerName) {
                  sellerName = o.seller.name;
                }
              }
            };
            collectOffers(typed.offers);
            // Zara ProductGroup: prices live on hasVariant[].offers
            const variants = (
              typed as { hasVariant?: unknown }
            ).hasVariant;
            const variantList = Array.isArray(variants) ? variants : [];
            for (const variant of variantList) {
              if (!variant || typeof variant !== 'object') continue;
              collectOffers((variant as { offers?: unknown }).offers);
            }
          }

          // Review.itemReviewed often carries Product name/image on HB.
          if (/Review/i.test(type) && typed.itemReviewed) {
            const ir = typed.itemReviewed;
            if (typeof ir.name === 'string' && !title) {
              const cleaned = cleanTitle(ir.name);
              if (isUsableTitle(cleaned)) title = cleaned;
            }
            if (typeof ir.image === 'string' && !imageUrl) imageUrl = ir.image;
            if (
              Array.isArray(ir.image) &&
              typeof ir.image[0] === 'string' &&
              !imageUrl
            ) {
              imageUrl = ir.image[0];
            }
            if (typeof ir.brand?.name === 'string' && !sellerName) {
              sellerName = ir.brand.name;
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  const ogTitle =
    html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html.match(/content=["']([^"']+)["'][^>]*property=["']og:title["']/i)?.[1];
  if (!title && isUsableTitle(ogTitle)) title = cleanTitle(ogTitle);

  const metaNameTitle = html.match(
    /<meta[^>]*name=["']title["'][^>]*content=["']([^"']+)["']/i,
  )?.[1];
  if (!title && isUsableTitle(metaNameTitle)) title = cleanTitle(metaNameTitle);

  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (!title && h1) {
    const cleaned = cleanTitle(h1.replace(/<[^>]+>/g, ' '));
    if (isUsableTitle(cleaned)) title = cleaned;
  }

  const ogImage =
    html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i)?.[1];
  if (!imageUrl && ogImage) imageUrl = ogImage;

  const metaPrice =
    html.match(
      /property=["']product:price:amount["'][^>]*content=["']([^"']+)["']/i,
    )?.[1] ??
    html.match(
      /content=["']([^"']+)["'][^>]*property=["']product:price:amount["']/i,
    )?.[1];
  pushPrice(preferredPrices, metaPrice);
  pushPrice(prices, metaPrice);

  // Microdata itemprop="price"
  for (const m of html.matchAll(
    /itemprop=["']price["'][^>]*content=["']([^"']+)["']/gi,
  )) {
    pushPrice(preferredPrices, m[1]);
    pushPrice(prices, m[1]);
  }

  // Hepsiburada / generic JSON price fields (prefer explicit product price keys)
  for (const m of html.matchAll(
    /"(?:price|currentPrice|sellingPrice|discountedPrice|finalPrice|priceToPay|amount|priceAmount|displayPrice|priceWithDecimal|listingPrice|valueAmount)"\s*:\s*"?(?<p>\d+(?:[.,]\d+)?|[^"]+)"?/gi,
  )) {
    pushPrice(preferredPrices, m.groups?.p);
    pushPrice(prices, m.groups?.p);
  }
  for (const m of html.matchAll(
    /"amount"\s*:\s*(?<p>\d+(?:\.\d+)?)\s*,\s*"currency"\s*:\s*"TRY"/gi,
  )) {
    pushPrice(preferredPrices, m.groups?.p);
    pushPrice(prices, m.groups?.p);
  }

  // Hepsiburada #offering-price or price-module_finalPrice text
  for (const m of html.matchAll(
    /(?:id=["']offering-price["']|price-module_finalPrice[^"']*|priceModule_finalPrice[^"']*|data-test-id=["']price-current-price["'])[^>]*>(?<inner>[\s\S]*?)</gi,
  )) {
    const text = (m.groups?.inner ?? '').replace(/<[^>]+>/g, '').trim();
    pushPrice(preferredPrices, text);
    pushPrice(prices, text);
  }

  // Teknosa PDP: .pdp-prices .prc / "price": "24950.00000000"
  const isTeknosaPage =
    (pageUrl != null && /teknosa\.com/i.test(pageUrl)) ||
    /class=["'][^"']*pdp-prices/i.test(html);
  if (isTeknosaPage) {
    const pdpBlock =
      html.match(
        /class=["'][^"']*pdp-prices[^"']*["'][\s\S]{0,1200}?(?=class=["'][^"']*pdp-|$)/i,
      )?.[0] ?? '';
    for (const m of pdpBlock.matchAll(
      /class=["'][^"']*prc[^"']*["'][^>]*>(?<p>[^<]{3,40})</gi,
    )) {
      pushPrice(preferredPrices, m.groups?.p);
      pushPrice(prices, m.groups?.p);
    }
    const embedded = html.match(
      /"price"\s*:\s*"(?<p>\d+(?:\.\d+)?)"/i,
    )?.groups?.p;
    pushPrice(preferredPrices, embedded);
    pushPrice(prices, embedded);
  }

  // Zara PDP: .money-amount__main / product-detail-info__price
  const isZaraPage =
    (pageUrl != null && /zara\.com/i.test(pageUrl)) ||
    /product-detail-info__price/i.test(html);
  if (isZaraPage) {
    for (const m of html.matchAll(
      /class=["'][^"']*money-amount__main[^"']*["'][^>]*>(?<p>[^<]{3,40})</gi,
    )) {
      pushPrice(preferredPrices, m.groups?.p);
      pushPrice(prices, m.groups?.p);
    }
    for (const m of html.matchAll(
      /class=["'][^"']*product-detail-info__price[^"']*["'][^>]*>(?<p>[\s\S]*?)<\//gi,
    )) {
      const text = (m.groups?.p ?? '').replace(/<[^>]+>/g, ' ').trim();
      pushPrice(preferredPrices, text);
      pushPrice(prices, text);
    }
  }

  // Mango PDP: finalPrice / Güncel fiyat
  const isMangoPage =
    (pageUrl != null && /mango\.com/i.test(pageUrl)) ||
    /finalPriceGroup|y_asRG_finalPrice/i.test(html);
  if (isMangoPage) {
    for (const m of html.matchAll(
      /class=["'][^"']*finalPrice(?!Group)[^"']*["'][^>]*>(?<p>[^<]{3,40})</gi,
    )) {
      pushPrice(preferredPrices, m.groups?.p);
      pushPrice(prices, m.groups?.p);
    }
    const guncel = html.match(
      /Güncel fiyat\s*\[\s*(?<p>[\d.,]+)\s*TL\s*\]/i,
    )?.groups?.p;
    pushPrice(preferredPrices, guncel);
    pushPrice(prices, guncel);
  }

  // H&M PDP: data-testid=white-price / ProductGroup offers
  const isHmPage =
    (pageUrl != null && /hm\.com/i.test(pageUrl)) ||
    /data-testid=["']white-price["']/i.test(html) ||
    /productpage\.\d+/i.test(html);
  if (isHmPage) {
    for (const m of html.matchAll(
      /data-testid=["'](?:white|red)-price["'][^>]*>(?<p>[^<]{3,40})</gi,
    )) {
      pushPrice(preferredPrices, m.groups?.p);
      pushPrice(prices, m.groups?.p);
    }
    const fiyatLabel = html.match(
      /Fiyat:\s*(?<p>[\d.,]+)\s*TL/i,
    )?.groups?.p;
    pushPrice(preferredPrices, fiyatLabel);
    pushPrice(prices, fiyatLabel);
  }

  const isAmazonPage =
    (pageUrl != null && /amazon\./i.test(pageUrl)) ||
    /"priceAmount"\s*:\s*\d+(?:\.\d+)?\s*,\s*"currencySymbol"\s*:\s*"TL"/i.test(
      html,
    );

  // Amazon: #corePriceDisplay_desktop_feature_div .a-price .a-offscreen,
  // fallback input#twister-plus-price-data-price value (e.g. 14279).
  if (isAmazonPage) {
    const amazonTrusted: number[] = [];

    const displayBlock = html.match(
      /id=["']corePriceDisplay_desktop_feature_div["'][\s\S]{0,5000}?(?=id=["']|$)/i,
    )?.[0];
    if (displayBlock) {
      for (const m of displayBlock.matchAll(
        /a-price[^>]*>[\s\S]*?<span[^>]*a-offscreen[^>]*>(?<p>[^<]+)<\/span>/gi,
      )) {
        const raw = (m.groups?.p ?? '').trim();
        if (!raw) continue;
        pushPrice(amazonTrusted, raw);
        if (amazonTrusted.length > 0) break;
      }
      if (amazonTrusted.length === 0) {
        const parts = displayBlock.match(
          /a-price-whole[^>]*>(?<w>[\d.]+)\s*<\/span>[\s\S]*?a-price-fraction[^>]*>(?<f>\d+)/i,
        );
        if (parts?.groups?.w) {
          pushPrice(
            amazonTrusted,
            `${parts.groups.w},${parts.groups.f ?? '00'}`,
          );
        }
      }
    }

    if (amazonTrusted.length === 0) {
      const twister = html.match(
        /id=["']twister-plus-price-data-price["'][^>]*value=["'](?<p>[^"']+)["']/i,
      )?.groups?.p;
      const twisterAlt = html.match(
        /value=["'](?<p>[^"']+)["'][^>]*id=["']twister-plus-price-data-price["']/i,
      )?.groups?.p;
      pushPrice(amazonTrusted, twister ?? twisterAlt);
    }

    if (amazonTrusted.length === 0) {
      const coreBlock = html.match(
        /id=["']corePrice_feature_div["'][\s\S]{0,4000}?(?=id=["']|$)/i,
      )?.[0];
      const coreOff = coreBlock?.match(
        /a-price[^>]*>[\s\S]*?<span[^>]*a-offscreen[^>]*>(?<p>[^<]+)<\/span>/i,
      )?.groups?.p;
      if (coreOff?.trim()) pushPrice(amazonTrusted, coreOff.trim());
    }

    const amazonAmount = pickBestPrice(amazonTrusted, amazonTrusted);
    if (amazonAmount != null) {
      if (!title) {
        const t = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
        if (t) {
          const cleaned = cleanTitle(t)
            .split('|')[0]
            ?.split(/\s[-–—]\s/)[0]
            ?.trim();
          if (isUsableTitle(cleaned)) title = cleaned;
        }
      }
      if (title) title = cleanTitle(title);
      if (!isUsableTitle(title)) title = undefined;
      if (!title && pageUrl) title = titleFromProductUrl(pageUrl);
      if (!sellerName) sellerName = 'Amazon.com.tr';
      return {
        title,
        imageUrl,
        sellerName,
        price: asMoney(amazonAmount),
      };
    }
  } else {
    // Non-Amazon: keep broader HTML price heuristics
    for (const m of html.matchAll(
      /a-price[^>]*>[\s\S]*?<span[^>]*a-offscreen[^>]*>(?<p>[^<]+)<\/span>/gi,
    )) {
      pushPrice(preferredPrices, m.groups?.p);
      pushPrice(prices, m.groups?.p);
    }
    for (const m of html.matchAll(
      /(?<p>\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s*(?:₺|TL)\b/gi,
    )) {
      pushPrice(prices, m.groups?.p);
    }
  }

  if (!title) {
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    if (t) {
      const cleaned = cleanTitle(t).split('|')[0]?.split(/\s[-–—]\s/)[0]?.trim();
      if (isUsableTitle(cleaned)) title = cleaned;
    }
  }
  if (title) title = cleanTitle(title);
  if (!isUsableTitle(title)) title = undefined;

  if (!title && pageUrl) {
    title = titleFromProductUrl(pageUrl);
  }

  if (!sellerName && pageUrl) {
    try {
      sellerName = new URL(pageUrl).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }
  }

  const teknosaSeller = html.match(/Satıcı:\s*([^<\n]+)/i)?.[1]?.trim();
  if (teknosaSeller) sellerName = decodeHtmlEntities(teknosaSeller);

  const amount = pickBestPrice(prices, preferredPrices);
  return {
    title,
    imageUrl,
    sellerName,
    price: amount != null ? asMoney(amount) : undefined,
  };
}
