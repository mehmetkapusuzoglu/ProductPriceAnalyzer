import { Injectable, Logger } from '@nestjs/common';
import {
  titleFromProductUrl,
  tryMoney,
  type ExtractedProductPreview,
  type FetchedPrice,
  type ProductRef,
  type ResolveInput,
  type ResolvedProduct,
} from '@ppa/shared';
import { BaseSourceAdapter } from './base.adapter';
import { fetchHtmlWithBrowser } from './browser-html';

@Injectable()
export class HepsiburadaAdapter extends BaseSourceAdapter {
  readonly sourceId = 'hepsiburada' as const;
  private readonly logger = new Logger(HepsiburadaAdapter.name);

  private async previewHb(url: string): Promise<ExtractedProductPreview | null> {
    // 1) Plain fetch + JSON/DOM extract
    const fromFetch = await this.fetchHtmlPreview(url);
    if (fromFetch?.price && fromFetch?.title) return fromFetch;

    // 2) Puppeteer when 403 / empty / bot wall (optional dep)
    this.logger.warn(`Hepsiburada fetch incomplete — trying browser for ${url}`);
    const fromBrowser = await fetchHtmlWithBrowser(url);
    if (fromBrowser?.price || fromBrowser?.title) {
      return {
        title: fromBrowser.title ?? fromFetch?.title,
        price: fromBrowser.price ?? fromFetch?.price,
        imageUrl: fromBrowser.imageUrl ?? fromFetch?.imageUrl,
        sellerName:
          fromBrowser.sellerName ?? fromFetch?.sellerName ?? 'Hepsiburada',
      };
    }

    if (fromFetch) return fromFetch;
    const slug = titleFromProductUrl(url);
    return slug ? { title: slug, sellerName: 'Hepsiburada' } : null;
  }

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const externalId = this.extractExternalId(input.url, [
      /-pm-([A-Z0-9]+)/i,
      /-p-([A-Z0-9]+)/i,
      /product\/([A-Z0-9]+)/i,
    ]);
    const preview = await this.previewHb(input.url);
    const price = preview?.price ?? tryMoney(0);
    if (!preview?.price) {
      this.logger.warn(`Hepsiburada price missing for ${input.url}`);
    }
    return {
      sourceId: this.sourceId,
      externalId,
      title:
        preview?.title ??
        titleFromProductUrl(input.url) ??
        `Hepsiburada ürün ${externalId}`,
      imageUrl: preview?.imageUrl,
      productUrl: input.url,
      sellerName: preview?.sellerName ?? 'Hepsiburada',
      price,
    };
  }

  async fetchPrice(ref: ProductRef): Promise<FetchedPrice> {
    const preview = await this.previewHb(ref.productUrl);
    if (preview?.price) {
      return {
        price: preview.price,
        sellerName: preview.sellerName ?? 'Hepsiburada',
        capturedAt: new Date().toISOString(),
      };
    }
    return {
      price: tryMoney(0),
      sellerName: 'Hepsiburada',
      capturedAt: new Date().toISOString(),
      isAnomaly: true,
      anomalyNote: 'Fiyat sayfadan okunamadı',
    };
  }
}
