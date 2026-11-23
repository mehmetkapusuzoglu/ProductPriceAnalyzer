import {
  extractHepsiburadaPreviewFromHtml,
  extractProductPreviewFromHtml,
  parseTurkishMoney,
  type ExtractedProductPreview,
} from '@ppa/shared';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

type BrowserPage = {
  setUserAgent: (ua: string) => Promise<void>;
  setExtraHTTPHeaders: (h: Record<string, string>) => Promise<void>;
  goto: (
    url: string,
    opts: { waitUntil: string; timeout: number },
  ) => Promise<unknown>;
  click: (sel: string, opts?: { timeout?: number }) => Promise<void>;
  waitForSelector: (
    sel: string,
    opts?: { timeout?: number },
  ) => Promise<unknown>;
  content: () => Promise<string>;
  evaluate: <T>(fn: () => T) => Promise<T>;
};

type Browser = {
  newPage: () => Promise<BrowserPage>;
  close: () => Promise<void>;
};

/**
 * Puppeteer fallback when plain fetch is blocked (HB 403 / empty shell).
 * Optional — returns null if `puppeteer` is not installed.
 */
export async function fetchHtmlWithBrowser(
  url: string,
): Promise<ExtractedProductPreview | null> {
  let launch: ((opts: unknown) => Promise<Browser>) | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('puppeteer') as {
      launch: (opts: unknown) => Promise<Browser>;
    };
    launch = mod.launch.bind(mod);
  } catch {
    return null;
  }

  const browser = await launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(BROWSER_UA);
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'tr-TR,tr;q=0.9',
      Referer: 'https://www.hepsiburada.com/',
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 });

    try {
      await page.click('#onetrust-accept-btn-handler', { timeout: 2000 });
    } catch {
      // ignore
    }

    await Promise.race([
      page.waitForSelector(
        '[data-test-id="price-current-price"], [data-test-id="title"], h1#product-name, h1',
        { timeout: 12_000 },
      ),
      page.waitForSelector('script#__NEXT_DATA__', { timeout: 12_000 }),
    ]).catch(() => undefined);

    await new Promise((r) => setTimeout(r, 1500));

    const html = await page.content();
    const isHb = /hepsiburada\.com/i.test(url);
    const preview = isHb
      ? extractHepsiburadaPreviewFromHtml(html, url)
      : extractProductPreviewFromHtml(html, url);

    if (!preview.price || !preview.title) {
      const live = await page.evaluate(() => {
        const titleEl = document.querySelector(
          'h1#product-name, [data-test-id="title"], h1',
        );
        const priceEl = document.querySelector(
          '[data-test-id="price-current-price"], [data-test-id="default-price"]',
        );
        return {
          title: titleEl?.textContent?.trim() ?? null,
          priceText: priceEl?.textContent?.trim() ?? null,
        };
      });
      if (!preview.title && live.title) {
        preview.title = live.title.replace(/\s+Fiyatı\s*$/i, '').trim();
      }
      if (!preview.price && live.priceText) {
        const n = parseTurkishMoney(live.priceText);
        if (n) preview.price = { amount: n, currency: 'TRY' };
      }
    }

    if (!preview.price && !preview.title) return null;
    return preview;
  } catch {
    return null;
  } finally {
    await browser.close().catch(() => undefined);
  }
}
