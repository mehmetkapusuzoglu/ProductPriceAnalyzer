import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { NotificationRulesService } from '../notifications/notification-rules.service';
import { QueueFacade } from './queue.facade';

@Injectable()
export class DigestProcessor implements OnModuleInit {
  private readonly logger = new Logger(DigestProcessor.name);

  constructor(
    private readonly queue: QueueFacade,
    private readonly rules: NotificationRulesService,
  ) {}

  onModuleInit(): void {
    this.queue.onDigest(async (data) => {
      const digest = this.rules.flushMorningDigest(data.deviceId);
      this.logger.log(
        digest
          ? `Morning digest sent for ${data.deviceId}`
          : `No pending digest for ${data.deviceId}`,
      );
    });
  }
}
