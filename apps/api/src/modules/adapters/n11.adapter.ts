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
export class N11Adapter extends BaseSourceAdapter {
  readonly sourceId = 'n11' as const;
  private readonly logger = new Logger(N11Adapter.name);

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const externalId = this.extractExternalId(input.url, [
      /-(\d+)(?:\?|$)/i,
      /urun\/.*?-(\d+)/i,
    ]);
    const preview = await this.fetchHtmlPreview(input.url);
    const price = preview?.price ?? tryMoney(0);
    if (!preview?.price) {
      this.logger.warn(`N11 price missing for ${input.url}`);
    }
    return {
      sourceId: this.sourceId,
      externalId,
      title:
        preview?.title ??
        titleFromProductUrl(input.url) ??
        `N11 ürün ${externalId}`,
      imageUrl: preview?.imageUrl,
      productUrl: input.url,
      sellerName: preview?.sellerName ?? 'N11',
      price,
    };
  }

  async fetchPrice(ref: ProductRef): Promise<FetchedPrice> {
    const preview = await this.fetchHtmlPreview(ref.productUrl);
    if (preview?.price) {
      return {
        price: preview.price,
        sellerName: preview.sellerName ?? 'N11',
        capturedAt: new Date().toISOString(),
      };
    }
    return {
      price: tryMoney(0),
      sellerName: 'N11',
      capturedAt: new Date().toISOString(),
      isAnomaly: true,
      anomalyNote: 'Fiyat sayfadan okunamadı',
    };
  }
}
