import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CHECK_INTERVAL_HOURS, effectiveInterval } from '@ppa/shared';
import { MemoryStore } from '../../storage/memory.store';
import { AdapterRegistry } from '../adapters/adapter.registry';
import { NotificationRulesService } from '../notifications/notification-rules.service';
import { PricesService } from '../prices/prices.service';
import { QueueFacade } from './queue.facade';

@Injectable()
export class ScrapeProcessor implements OnModuleInit {
  private readonly logger = new Logger(ScrapeProcessor.name);

  constructor(
    private readonly queue: QueueFacade,
    private readonly store: MemoryStore,
    private readonly adapters: AdapterRegistry,
    private readonly prices: PricesService,
    private readonly rules: NotificationRulesService,
  ) {}

  onModuleInit(): void {
    this.queue.onScrape(async (data) => this.process(data.productId, data.deviceId));
  }

  async process(productId: string, deviceId = 'demo-device'): Promise<void> {
    const product = this.store.products.get(productId);
    if (!product) {
      this.logger.warn(`scrape skipped, missing product ${productId}`);
      return;
    }
    const adapter = this.adapters.getById(product.sourceId);
    if (!adapter) {
      this.logger.warn(`no adapter for ${product.sourceId}`);
      return;
    }

    const device = this.store.getOrCreateDevice(deviceId, 'android');
    const interval = effectiveInterval(
      product.checkInterval,
      device.prefs.batterySaver,
    );
    this.logger.log(
      `Scraping ${productId} via ${adapter.sourceId} (effective interval ${interval} = ${CHECK_INTERVAL_HOURS[interval]}h)`,
    );

    const fetched = await adapter.fetchPrice({
      sourceId: product.sourceId,
      externalId: product.externalId,
      productUrl: product.productUrl,
    });

    // Drop validation: reject fake zero / absurd drops already flagged by adapter
    if (fetched.price.amount <= 0) {
      this.logger.warn(`Rejected non-positive price for ${productId}`);
      return;
    }

    this.prices.appendPrice(productId, fetched);
    const updated = this.store.products.get(productId)!;
    this.rules.evaluate(deviceId, updated);
  }
}
