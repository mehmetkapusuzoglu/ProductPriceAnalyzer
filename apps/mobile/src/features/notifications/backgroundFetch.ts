import { Platform } from 'react-native';
import { runPriceMonitorCycle } from './priceMonitor';

type BackgroundFetchModule = typeof import('react-native-background-fetch').default;

let BackgroundFetch: BackgroundFetchModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  BackgroundFetch = require('react-native-background-fetch').default;
} catch {
  BackgroundFetch = null;
}

const CUSTOM_TASK_ID = 'com.transistorsoft.ppa-price-check';

async function onFetchEvent(taskId: string): Promise<void> {
  console.warn('[backgroundFetch] event', taskId, Platform.OS);
  try {
    await runPriceMonitorCycle();
  } catch (e) {
    console.warn('[backgroundFetch] cycle failed', e);
  } finally {
    BackgroundFetch?.finish(taskId);
  }
}

/**
 * Periodic OS background fetch (iOS BGAppRefresh + Android JobScheduler).
 * Complements Notifee trigger ticks; on iOS this is the reliable wake path.
 */
export async function configureBackgroundFetch(): Promise<void> {
  if (!BackgroundFetch) {
    console.warn('[backgroundFetch] native module missing — rebuild the app');
    return;
  }

  try {
    const status = await BackgroundFetch.configure(
      {
        minimumFetchInterval: 15, // iOS minimum; due-interval logic still gates work
        stopOnTerminate: false,
        startOnBoot: true,
        enableHeadless: true,
        requiredNetworkType: BackgroundFetch.NETWORK_TYPE_ANY,
        requiresCharging: false,
        requiresDeviceIdle: false,
        requiresBatteryNotLow: false,
        requiresStorageNotLow: false,
      },
      (taskId) => {
        void onFetchEvent(taskId);
      },
      (taskId) => {
        console.warn('[backgroundFetch] timeout', taskId);
        BackgroundFetch?.finish(taskId);
      },
    );
    console.warn('[backgroundFetch] configured', status);

    // Extra scheduled task so iOS/Android can wake closer to product intervals.
    try {
      await BackgroundFetch.scheduleTask({
        taskId: CUSTOM_TASK_ID,
        delay: 60 * 60 * 1000,
        periodic: true,
        requiresCharging: false,
        requiredNetworkType: BackgroundFetch.NETWORK_TYPE_ANY,
        forceAlarmManager: Platform.OS === 'android',
      });
    } catch (e) {
      console.warn('[backgroundFetch] scheduleTask skipped', e);
    }
  } catch (e) {
    console.warn('[backgroundFetch] configure failed', e);
  }
}

/** Android headless entry — registered from index.js */
export function registerBackgroundFetchHeadless(): void {
  if (!BackgroundFetch) return;
  try {
    BackgroundFetch.registerHeadlessTask(async (event) => {
      const taskId = event.taskId;
      console.warn('[backgroundFetch] headless', taskId);
      try {
        await runPriceMonitorCycle();
      } catch (e) {
        console.warn('[backgroundFetch] headless failed', e);
      } finally {
        BackgroundFetch?.finish(taskId);
      }
    });
  } catch (e) {
    console.warn('[backgroundFetch] headless register failed', e);
  }
}
