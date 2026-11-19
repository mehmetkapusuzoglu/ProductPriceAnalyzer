import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { MemoryStore } from '../../storage/memory.store';
import { QueueFacade } from './queue.facade';

/**
 * Lightweight cron stand-in: enqueues scrape jobs on an interval.
 * Replace with @nestjs/schedule or BullMQ repeatable jobs in production.
 */
@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly logger = new Logger(SchedulerService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly store: MemoryStore,
    private readonly queue: QueueFacade,
  ) {}

  onModuleInit(): void {
    const ms = Number(process.env.SCRAPE_TICK_MS ?? 60_000);
    this.logger.log(`Scheduler tick every ${ms}ms`);
    this.timer = setInterval(() => {
      void this.tick();
    }, ms);
    // Kick once shortly after boot for demo
    setTimeout(() => void this.tick(), 2_000);
  }

  private async tick(): Promise<void> {
    const productIds = [...this.store.products.keys()];
    this.logger.debug(`Enqueue scrape for ${productIds.length} products`);
    for (const productId of productIds) {
      await this.queue.enqueueScrape({ productId, deviceId: 'demo-device' });
    }
    // Morning digest stub once per tick in memory mode is noisy; only when env set
    if (process.env.FORCE_DIGEST === '1') {
      await this.queue.enqueueDigest({ deviceId: 'demo-device' });
    }
  }
}
