import { Injectable } from '@nestjs/common';
import type { NotificationPrefs } from '@ppa/shared';

@Injectable()
export class QuietHoursService {
  isQuiet(prefs: NotificationPrefs, now = new Date()): boolean {
    if (!prefs.quietHoursEnabled) return false;
    const minutes = now.getHours() * 60 + now.getMinutes();
    const start = this.parseHm(prefs.quietStart);
    const end = this.parseHm(prefs.quietEnd);
    if (start === end) return false;
    if (start < end) return minutes >= start && minutes < end;
    // wraps midnight e.g. 22:00–08:00
    return minutes >= start || minutes < end;
  }

  private parseHm(value: string): number {
    const [h, m] = value.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
}
