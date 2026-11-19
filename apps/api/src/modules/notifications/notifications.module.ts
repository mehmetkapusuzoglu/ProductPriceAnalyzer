import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationRulesService } from './notification-rules.service';
import { QuietHoursService } from './quiet-hours.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationRulesService, QuietHoursService],
  exports: [NotificationRulesService, QuietHoursService],
})
export class NotificationsModule {}
