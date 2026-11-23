import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { mmkvKeys, storage } from '../../services/mmkv';
import { apiClient } from '../../services/apiClient';
import {
  getFcmToken,
  requestPushPermission,
  subscribeForegroundMessages,
} from './messaging';
import { requestLocalNotificationPermission } from './localAlerts';

function ensureDeviceId(): string {
  const existing = storage.getString(mmkvKeys.deviceId);
  if (existing) return existing;
  const id = `dev_${Platform.OS}_${Date.now().toString(36)}`;
  storage.set(mmkvKeys.deviceId, id);
  return id;
}

/** Registers device JWT + FCM token; listens for foreground pushes. */
export function usePushBootstrap(): void {
  const qc = useQueryClient();

  useEffect(() => {
    let unsub: () => void = () => {};

    void (async () => {
      const deviceId = ensureDeviceId();
      // Local Notifee alerts work without Firebase.
      try {
        await requestLocalNotificationPermission();
      } catch (e) {
        console.warn('[push] local permission skipped', e);
      }
      // FCM only when real google-services.json is provided (FIREBASE_ENABLED).
      let pushToken: string | undefined;
      try {
        const granted = await requestPushPermission();
        pushToken = granted ? await getFcmToken() : undefined;
      } catch (e) {
        console.warn('[push] fcm bootstrap skipped', e);
      }
      try {
        await apiClient.registerDevice(
          deviceId,
          Platform.OS === 'ios' ? 'ios' : 'android',
          pushToken,
        );
      } catch {
        // offline mock path is fine
      }
      try {
        unsub = subscribeForegroundMessages((productId) => {
          void qc.invalidateQueries({ queryKey: ['watchlist'] });
          if (productId) {
            void qc.invalidateQueries({ queryKey: ['product', productId] });
          }
        });
      } catch (e) {
        console.warn('[push] foreground subscribe skipped', e);
      }
    })();

    return () => {
      unsub();
    };
  }, [qc]);
}
