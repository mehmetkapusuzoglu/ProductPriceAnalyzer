import { Injectable } from '@nestjs/common';
import type { SourceAdapter } from './source-adapter';
import { TrendyolAdapter } from './trendyol.adapter';
import { HepsiburadaAdapter } from './hepsiburada.adapter';
import { AmazonTrAdapter } from './amazon-tr.adapter';
import { N11Adapter } from './n11.adapter';
import { TeknosaAdapter } from './teknosa.adapter';
import { GenericAdapter } from './generic.adapter';

@Injectable()
export class AdapterRegistry {
  private readonly adapters: SourceAdapter[];

  constructor(
    trendyol: TrendyolAdapter,
    hepsiburada: HepsiburadaAdapter,
    amazonTr: AmazonTrAdapter,
    n11: N11Adapter,
    teknosa: TeknosaAdapter,
    generic: GenericAdapter,
  ) {
    this.adapters = [trendyol, hepsiburada, amazonTr, n11, teknosa, generic];
  }

  findForUrl(url: string): SourceAdapter | undefined {
    return this.adapters.find((a) => a.canHandle(url));
  }

  getById(sourceId: string): SourceAdapter | undefined {
    return this.adapters.find((a) => a.sourceId === sourceId);
  }

  all(): SourceAdapter[] {
    return [...this.adapters];
  }
}
