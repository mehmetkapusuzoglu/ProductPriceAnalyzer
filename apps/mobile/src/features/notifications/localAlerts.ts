import { Platform } from 'react-native';
import notifee, {
  AndroidImportance,
  AuthorizationStatus,
} from '@notifee/react-native';
import type { NotificationRuleKind } from '@ppa/shared';

export const ALERT_CHANNEL_ID = 'price-alerts';
export const TICK_CHANNEL_ID = 'price-check-tick';
export const TICK_NOTIFICATION_ID = 'ppa-price-check-tick';

export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await notifee.createChannel({
    id: ALERT_CHANNEL_ID,
    name: 'Fiyat uyarıları',
    importance: AndroidImportance.HIGH,
  });
  await notifee.createChannel({
    id: TICK_CHANNEL_ID,
    name: 'Fiyat kontrol zamanlayıcı',
    importance: AndroidImportance.NONE,
  });
}

/** Local alerts work without Firebase — request Notifee / system permission. */
export async function requestLocalNotificationPermission(): Promise<boolean> {
  try {
    await ensureNotificationChannels();
    const settings = await notifee.requestPermission();
    const status = settings.authorizationStatus;
    return (
      status === AuthorizationStatus.AUTHORIZED ||
      status === AuthorizationStatus.PROVISIONAL
    );
  } catch (e) {
    console.warn('[localAlerts] permission failed', e);
    return false;
  }
}

export async function displayPriceAlert(opts: {
  kind: NotificationRuleKind;
  productId: string;
  title: string;
  body: string;
}): Promise<void> {
  try {
    await ensureNotificationChannels();
    await notifee.displayNotification({
      id: `ppa-alert-${opts.kind}-${opts.productId}`,
      title: opts.title,
      body: opts.body,
      data: {
        productId: opts.productId,
        kind: opts.kind,
      },
      android: {
        channelId: ALERT_CHANNEL_ID,
        pressAction: { id: 'default' },
        importance: AndroidImportance.HIGH,
      },
      ios: {
        sound: 'default',
        // Time-sensitive so target hits surface even during Focus modes when allowed
        interruptionLevel: 'timeSensitive',
        foregroundPresentationOptions: {
          banner: true,
          list: true,
          sound: true,
          badge: true,
        },
      },
    });
  } catch (e) {
    console.warn('[localAlerts] display failed', e);
  }
}
