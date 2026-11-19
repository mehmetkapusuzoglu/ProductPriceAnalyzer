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
export class HepsiburadaAdapter extends BaseSourceAdapter {
  readonly sourceId = 'hepsiburada' as const;
  private readonly logger = new Logger(HepsiburadaAdapter.name);

  async resolveProduct(input: ResolveInput): Promise<ResolvedProduct> {
    const externalId = this.extractExternalId(input.url, [
      /-pm-([A-Z0-9]+)/i,
      /-p-([A-Z0-9]+)/i,
      /product\/([A-Z0-9]+)/i,
    ]);
    const preview = await this.fetchHtmlPreview(input.url);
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
    const preview = await this.fetchHtmlPreview(ref.productUrl);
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
