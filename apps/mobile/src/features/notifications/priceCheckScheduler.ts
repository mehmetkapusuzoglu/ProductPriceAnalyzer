import { Platform } from 'react-native';
import notifee, {
  AndroidImportance,
  TriggerType,
  type TimestampTrigger,
} from '@notifee/react-native';
import {
  ensureNotificationChannels,
  TICK_CHANNEL_ID,
  TICK_NOTIFICATION_ID,
} from './localAlerts';

/**
 * Schedules a low-noise trigger that can wake JS (Notifee background event).
 * On iOS, OS BackgroundFetch is the primary wake path; this is a backup.
 */
export async function scheduleNextPriceCheckTick(
  atMs: number | null,
): Promise<void> {
  try {
    await notifee.cancelNotification(TICK_NOTIFICATION_ID);
  } catch {
    // ignore
  }
  if (atMs == null) return;

  const when = Math.max(atMs, Date.now() + 60_000);
  try {
    await ensureNotificationChannels();
    const trigger: TimestampTrigger = {
      type: TriggerType.TIMESTAMP,
      timestamp: when,
      ...(Platform.OS === 'android'
        ? {
            alarmManager: {
              allowWhileIdle: true,
            },
          }
        : {
            // iOS: repeat is handled by reschedule-after-cycle
            repeats: false,
          }),
    };
    await notifee.createTriggerNotification(
      {
        id: TICK_NOTIFICATION_ID,
        title: Platform.OS === 'ios' ? '' : 'Fiyat kontrolü',
        body:
          Platform.OS === 'ios'
            ? ''
            : 'Takip listesi kontrol ediliyor…',
        data: { kind: 'PRICE_CHECK_TICK' },
        android: {
          channelId: TICK_CHANNEL_ID,
          importance: AndroidImportance.NONE,
          pressAction: { id: 'default' },
          onlyAlertOnce: true,
          localOnly: true,
        },
        ios: {
          sound: undefined,
          // iOS 15+: avoid banner noise for scheduler ticks
          interruptionLevel: 'passive',
        },
      },
      trigger,
    );
    console.warn(
      '[priceCheckScheduler] next tick',
      Platform.OS,
      new Date(when).toISOString(),
    );
  } catch (e) {
    console.warn('[priceCheckScheduler] schedule failed', e);
  }
}

export async function cancelPriceCheckTicks(): Promise<void> {
  try {
    await notifee.cancelNotification(TICK_NOTIFICATION_ID);
  } catch {
    // ignore
  }
}
