import { Platform } from 'react-native';
import notifee, { AndroidImportance, EventType } from '@notifee/react-native';

/**
 * Firebase Messaging + Notifee wiring.
 * Requires google-services.json / GoogleService-Info.plist at native build time.
 * In JS-only environments without native modules linked, calls are no-ops.
 */

type MessagingFn = typeof import('@react-native-firebase/messaging').default;

let messagingFactory: MessagingFn | null = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  messagingFactory = require('@react-native-firebase/messaging').default;
} catch {
  messagingFactory = null;
}

function asStringData(
  data?: { [key: string]: string | object },
): Record<string, string> | undefined {
  if (!data) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = typeof v === 'string' ? v : JSON.stringify(v);
  }
  return out;
}

export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await notifee.createChannel({
      id: 'price-alerts',
      name: 'Fiyat uyarıları',
      importance: AndroidImportance.HIGH,
    });
  } catch (e) {
    console.warn('[notifee] channel create failed', e);
  }
}

export async function requestPushPermission(): Promise<boolean> {
  if (!FIREBASE_ENABLED || !messagingFactory) return false;
  try {
    await ensureAndroidChannel();
    const messaging = messagingFactory();
    const auth = await messaging.requestPermission();
    // AuthorizationStatus enum lives on the default export factory in RNFirebase
    const statuses = messagingFactory.AuthorizationStatus;
    const enabled =
      auth === statuses.AUTHORIZED || auth === statuses.PROVISIONAL;
    return enabled;
  } catch (e) {
    console.warn('[fcm] permission failed', e);
    return false;
  }
}

export async function getFcmToken(): Promise<string | undefined> {
  if (!FIREBASE_ENABLED || !messagingFactory) return undefined;
  try {
    const messaging = messagingFactory();
    await messaging.registerDeviceForRemoteMessages();
    return await messaging.getToken();
  } catch (e) {
    console.warn('[fcm] getToken failed', e);
    return undefined;
  }
}

export async function displayRemoteMessage(remoteMessage: {
  notification?: { title?: string | null; body?: string | null } | null;
  data?: { [key: string]: string | object };
}): Promise<void> {
  try {
    await ensureAndroidChannel();
    await notifee.displayNotification({
      title: remoteMessage.notification?.title ?? 'Fiyat bildirimi',
      body: remoteMessage.notification?.body ?? '',
      data: asStringData(remoteMessage.data),
      android: {
        channelId: 'price-alerts',
        pressAction: { id: 'default' },
      },
    });
  } catch (e) {
    console.warn('[notifee] display failed', e);
  }
}

/** Set false after placing a real google-services.json / GoogleService-Info.plist. */
export const FIREBASE_ENABLED = false;

export function setupBackgroundMessaging(): void {
  if (!messagingFactory || !FIREBASE_ENABLED) {
    console.log('[fcm] stub mode (FIREBASE_ENABLED=false)');
    return;
  }
  try {
    const messaging = messagingFactory();
    messaging.setBackgroundMessageHandler(async (remoteMessage) => {
      await displayRemoteMessage(remoteMessage);
    });
  } catch (e) {
    console.warn('[fcm] background handler setup failed', e);
  }

  try {
    notifee.onBackgroundEvent(async ({ type, detail }) => {
      if (type === EventType.PRESS) {
        console.log('[notifee] background press', detail.notification?.data);
      }
    });
  } catch (e) {
    console.warn('[notifee] background event setup failed', e);
  }
}

export function subscribeForegroundMessages(
  onMessage: (productId?: string) => void,
): () => void {
  if (!FIREBASE_ENABLED || !messagingFactory) return () => undefined;
  try {
    const messaging = messagingFactory();
    const unsub = messaging.onMessage(async (remoteMessage) => {
      await displayRemoteMessage(remoteMessage);
      const productId = remoteMessage.data?.productId;
      onMessage(typeof productId === 'string' ? productId : undefined);
    });
    return unsub;
  } catch {
    return () => undefined;
  }
}
