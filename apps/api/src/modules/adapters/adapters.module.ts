import { Module } from '@nestjs/common';
import { AdapterRegistry } from './adapter.registry';
import { TrendyolAdapter } from './trendyol.adapter';
import { HepsiburadaAdapter } from './hepsiburada.adapter';
import { AmazonTrAdapter } from './amazon-tr.adapter';
import { N11Adapter } from './n11.adapter';
import { TeknosaAdapter } from './teknosa.adapter';
import { GenericAdapter } from './generic.adapter';

@Module({
  providers: [
    TrendyolAdapter,
    HepsiburadaAdapter,
    AmazonTrAdapter,
    N11Adapter,
    TeknosaAdapter,
    GenericAdapter,
    AdapterRegistry,
  ],
  exports: [AdapterRegistry],
})
export class AdaptersModule {}
