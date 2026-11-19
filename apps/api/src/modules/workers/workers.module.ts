import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { AdaptersModule } from '../adapters/adapters.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PricesModule } from '../prices/prices.module';
import { ScrapeProcessor } from './scrape.processor';
import { DigestProcessor } from './digest.processor';
import { QueueFacade } from './queue.facade';
import { SchedulerService } from './scheduler.service';

/**
 * BullMQ wiring with graceful in-memory fallback when Redis is unavailable.
 * Set REDIS_URL to enable real BullMQ queues.
 */
@Module({
  imports: [AdaptersModule, PricesModule, NotificationsModule],
  providers: [QueueFacade, ScrapeProcessor, DigestProcessor, SchedulerService],
  exports: [QueueFacade],
})
export class WorkersModule implements OnModuleInit {
  private readonly logger = new Logger(WorkersModule.name);

  onModuleInit(): void {
    this.logger.log(
      process.env.REDIS_URL
        ? 'Workers using BullMQ via REDIS_URL'
        : 'Workers using in-memory queue stub (set REDIS_URL for BullMQ)',
    );
  }
}
