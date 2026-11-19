import { Injectable, Logger } from '@nestjs/common';
import {
  titleFromProductUrl,
  tryMoney,
  type FetchedPrice,
  type ProductRef,
  type ResolveInput,
  type ResolvedProduct,
} from '@ppa/shared';
import { BaseSourceAdapter } from './base.adapter';

@Injectable()
export class TrendyolAdapter extends BaseSourceAdapter {
  readonly sourceId = 'trendyol' as const;
  private readonly logger = new Logger(TrendyolAdapter.name);

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const externalId = this.extractExternalId(input.url, [
      /-p-(\d+)/i,
      /product\/(\d+)/i,
    ]);
    const preview = await this.fetchHtmlPreview(input.url);
    const price = preview?.price ?? tryMoney(0);
    if (!preview?.price) {
      this.logger.warn(`Trendyol price missing for ${input.url}`);
    }
    return {
      sourceId: this.sourceId,
      externalId,
      title:
        preview?.title ??
        titleFromProductUrl(input.url) ??
        `Trendyol ürün ${externalId}`,
      imageUrl: preview?.imageUrl,
      productUrl: input.url,
      sellerName: preview?.sellerName ?? 'Trendyol',
      price,
    };
  }

  async fetchPrice(ref: ProductRef): Promise<FetchedPrice> {
    const preview = await this.fetchHtmlPreview(ref.productUrl);
    if (preview?.price) {
      return {
        price: preview.price,
        sellerName: preview.sellerName ?? 'Trendyol',
        capturedAt: new Date().toISOString(),
      };
    }
    return {
      price: tryMoney(0),
      sellerName: 'Trendyol',
      capturedAt: new Date().toISOString(),
      isAnomaly: true,
      anomalyNote: 'Fiyat sayfadan okunamadı',
    };
  }
}
