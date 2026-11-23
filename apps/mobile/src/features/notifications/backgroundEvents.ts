import notifee, { EventType } from '@notifee/react-native';
import { runPriceMonitorCycle } from './priceMonitor';

let registered = false;

/**
 * Must run early (index.js) so trigger ticks wake JS when the app is backgrounded/killed.
 */
export function registerPriceCheckBackgroundEvents(): void {
  if (registered) return;
  registered = true;

  notifee.onBackgroundEvent(async ({ type, detail }) => {
    try {
      if (
        type === EventType.DELIVERED &&
        detail.notification?.data?.kind === 'PRICE_CHECK_TICK'
      ) {
        // Dismiss scheduler tick immediately — only real price alerts should stay.
        try {
          if (detail.notification?.id) {
            await notifee.cancelNotification(detail.notification.id);
          }
        } catch {
          // ignore
        }
        console.warn('[bg] price check tick delivered');
        await runPriceMonitorCycle();
        return;
      }
      if (type === EventType.PRESS) {
        console.warn(
          '[bg] notification press',
          detail.notification?.data,
        );
      }
    } catch (e) {
      console.warn('[bg] price check event failed', e);
    }
  });
}
