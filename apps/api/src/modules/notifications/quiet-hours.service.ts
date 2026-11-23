import { Injectable } from '@nestjs/common';
import { isQuietHours, type NotificationPrefs } from '@ppa/shared';

@Injectable()
export class QuietHoursService {
  isQuiet(prefs: NotificationPrefs, now = new Date()): boolean {
    return isQuietHours(prefs, now);
  }
}
