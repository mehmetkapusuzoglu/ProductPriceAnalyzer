import { Injectable, Logger } from '@nestjs/common';
import type {
  FetchedPrice,
  ProductRef,
  ResolveInput,
  ResolvedProduct,
  SourceId,
} from '@ppa/shared';
import { titleFromProductUrl, tryMoney } from '@ppa/shared';
import { BaseSourceAdapter } from './base.adapter';

/**
 * Catch-all adapter: fetches HTML and extracts price/title when possible.
 */
@Injectable()
export class GenericAdapter extends BaseSourceAdapter {
  readonly sourceId: SourceId = 'other';
  private readonly logger = new Logger(GenericAdapter.name);

  canHandle(url: string): boolean {
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const parsed = new URL(input.url);
    const host = parsed.hostname.replace(/^www\./i, '');
    const pathTail = parsed.pathname.split('/').filter(Boolean).pop() ?? 'product';
    const externalId = `other_${Buffer.from(parsed.href).toString('base64url').slice(0, 24)}`;
    const preview = await this.fetchHtmlPreview(input.url);
    const price = preview?.price ?? tryMoney(0);

    return {
      sourceId: this.sourceId,
      externalId,
      title:
        preview?.title ??
        titleFromProductUrl(input.url) ??
        `Ürün · ${host} · ${decodeURIComponent(pathTail).slice(0, 48)}`,
      productUrl: parsed.toString(),
      sellerName: preview?.sellerName ?? host,
      imageUrl: preview?.imageUrl,
      price,
    };
  }

  async fetchPrice(ref: ProductRef): Promise<FetchedPrice> {
    const preview = await this.fetchHtmlPreview(ref.productUrl);
    if (preview?.price) {
      return {
        price: preview.price,
        sellerName: preview.sellerName,
        capturedAt: new Date().toISOString(),
      };
    }
    this.logger.warn(`No price extracted for ${ref.productUrl}`);
    return {
      price: tryMoney(0),
      sellerName: 'Diğer',
      capturedAt: new Date().toISOString(),
      isAnomaly: true,
      anomalyNote: 'Fiyat sayfadan okunamadı',
    };
  }
}
