import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue, Worker, type Job } from 'bullmq';
import IORedis from 'ioredis';

export type ScrapeJobData = { productId: string; deviceId?: string };
export type DigestJobData = { deviceId: string };

type Handler<T> = (data: T) => Promise<void>;

/**
 * Thin facade: real BullMQ when Redis is up, otherwise setImmediate stub.
 */
@Injectable()
export class QueueFacade implements OnModuleDestroy {
  private readonly logger = new Logger(QueueFacade.name);
  private connection: IORedis | null = null;
  private scrapeQueue: Queue<ScrapeJobData> | null = null;
  private digestQueue: Queue<DigestJobData> | null = null;
  private workers: Worker[] = [];
  private scrapeHandler: Handler<ScrapeJobData> | null = null;
  private digestHandler: Handler<DigestJobData> | null = null;
  readonly mode: 'bullmq' | 'memory';

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      this.mode = 'bullmq';
      this.connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
      this.scrapeQueue = new Queue('scrape', { connection: this.connection });
      this.digestQueue = new Queue('morning_digest', {
        connection: this.connection,
      });
    } else {
      this.mode = 'memory';
    }
  }

  onScrape(handler: Handler<ScrapeJobData>): void {
    this.scrapeHandler = handler;
    if (this.mode === 'bullmq' && this.connection) {
      const worker = new Worker<ScrapeJobData>(
        'scrape',
        async (job: Job<ScrapeJobData>) => handler(job.data),
        { connection: this.connection, concurrency: 2 },
      );
      this.workers.push(worker);
    }
  }

  onDigest(handler: Handler<DigestJobData>): void {
    this.digestHandler = handler;
    if (this.mode === 'bullmq' && this.connection) {
      const worker = new Worker<DigestJobData>(
        'morning_digest',
        async (job: Job<DigestJobData>) => handler(job.data),
        { connection: this.connection, concurrency: 1 },
      );
      this.workers.push(worker);
    }
  }

  async enqueueScrape(data: ScrapeJobData): Promise<void> {
    if (this.scrapeQueue) {
      await this.scrapeQueue.add('fetch-price', data, {
        removeOnComplete: 100,
        attempts: 2,
      });
      return;
    }
    setImmediate(() => {
      void this.scrapeHandler?.(data).catch((err) =>
        this.logger.error(`memory scrape failed: ${String(err)}`),
      );
    });
  }

  async enqueueDigest(data: DigestJobData): Promise<void> {
    if (this.digestQueue) {
      await this.digestQueue.add('morning', data, { removeOnComplete: 50 });
      return;
    }
    setImmediate(() => {
      void this.digestHandler?.(data).catch((err) =>
        this.logger.error(`memory digest failed: ${String(err)}`),
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.close()));
    await this.scrapeQueue?.close();
    await this.digestQueue?.close();
    this.connection?.disconnect();
  }
}
