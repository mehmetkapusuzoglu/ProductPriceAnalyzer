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
export class AmazonTrAdapter extends BaseSourceAdapter {
  readonly sourceId = 'amazon_tr' as const;
  private readonly logger = new Logger(AmazonTrAdapter.name);

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const externalId = this.extractExternalId(input.url, [
      /\/dp\/([A-Z0-9]{10})/i,
      /\/gp\/product\/([A-Z0-9]{10})/i,
    ]);
    const preview = await this.fetchHtmlPreview(input.url);
    const price = preview?.price ?? tryMoney(0);
    if (!preview?.price) {
      this.logger.warn(`Amazon TR price missing for ${input.url}`);
    }
    return {
      sourceId: this.sourceId,
      externalId,
      title:
        preview?.title ??
        titleFromProductUrl(input.url) ??
        `Amazon TR ürün ${externalId}`,
      imageUrl: preview?.imageUrl,
      productUrl: input.url,
      sellerName: preview?.sellerName ?? 'Amazon.com.tr',
      price,
    };
  }

  async fetchPrice(ref: ProductRef): Promise<FetchedPrice> {
    const preview = await this.fetchHtmlPreview(ref.productUrl);
    if (preview?.price) {
      return {
        price: preview.price,
        sellerName: preview.sellerName ?? 'Amazon.com.tr',
        capturedAt: new Date().toISOString(),
      };
    }
    return {
      price: tryMoney(0),
      sellerName: 'Amazon.com.tr',
      capturedAt: new Date().toISOString(),
      isAnomaly: true,
      anomalyNote: 'Fiyat sayfadan okunamadı',
    };
  }
}
