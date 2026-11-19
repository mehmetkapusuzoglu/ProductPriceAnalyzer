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
    .replace(/\s+Fiyatı\s*$/i, '')
    .replace(/\s*\|\s*Hepsiburada.*$/i, '')
    .replace(/\s*[-–—]\s*Hepsiburada.*$/i, '')
    .replace(/\s*\|\s*Trendyol.*$/i, '')
    .replace(/\s*\|\s*Teknosa.*$/i, '')
    .replace(/\s*\|\s*N11.*$/i, '')
    .replace(/["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Derive a readable product name from a shop URL slug (Teknosa / Hepsiburada / …). */
export function titleFromProductUrl(pageUrl: string): string | undefined {
  try {
    const path = new URL(pageUrl).pathname;
    const segment = decodeURIComponent(
      path.split('/').filter(Boolean).pop() ?? '',
    );
    // Hepsiburada: …-pm-HBC000… / …-p-HBCV… ; Teknosa/Trendyol: …-p-123456
    const slug = segment
      .replace(/-pm-[a-z0-9]+$/i, '')
      .replace(/-p-[a-z0-9]+$/i, '')
      .replace(/\.html?$/i, '')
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

/** Parse TR money strings: 21.999,00 | 21.999 | 21999,5 | 21999 | 10228.00 */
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

  // 10228.00 / 9993.67 (dot decimals)
  if (/^\d+\.\d{1,2}$/.test(cleaned)) {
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

/**
 * Best-effort product preview from raw HTML (Hepsiburada, Teknosa, Trendyol, …).
 */
export function extractProductPreviewFromHtml(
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
            const offers = typed.offers;
            const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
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
    /"(?:price|currentPrice|sellingPrice|discountedPrice|finalPrice|priceToPay|amount)"\s*:\s*"?(?<p>\d+(?:[.,]\d+)?)"?/gi,
  )) {
    pushPrice(preferredPrices, m.groups?.p);
    pushPrice(prices, m.groups?.p);
  }

  // Hepsiburada #offering-price or price-module_finalPrice text
  for (const m of html.matchAll(
    /(?:id=["']offering-price["']|price-module_finalPrice[^"']*["'])[^>]*>(?<inner>[\s\S]*?)</gi,
  )) {
    const text = (m.groups?.inner ?? '').replace(/<[^>]+>/g, '').trim();
    pushPrice(preferredPrices, text);
    pushPrice(prices, text);
  }

  for (const m of html.matchAll(
    /(?<p>\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s*(?:₺|TL)\b/gi,
  )) {
    pushPrice(prices, m.groups?.p);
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
