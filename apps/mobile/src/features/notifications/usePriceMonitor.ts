import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { runPriceMonitorCycle } from './priceMonitor';
import { requestLocalNotificationPermission } from './localAlerts';
import { configureBackgroundFetch } from './backgroundFetch';

const POLL_MS = 60_000;

/**
 * Foreground/AppState driver + OS BackgroundFetch (iOS/Android).
 * Keeps Notifee trigger ticks scheduled as a backup wake path.
 */
export function usePriceMonitor(): void {
  const qc = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const cycle = async (forceAll = false) => {
      if (cancelled || running.current) return;
      running.current = true;
      try {
        const result = await runPriceMonitorCycle({ forceAll });
        if (result.updated > 0 || result.notified > 0) {
          void qc.invalidateQueries({ queryKey: ['watchlist'] });
          void qc.invalidateQueries({ queryKey: ['deals'] });
        }
      } catch (e) {
        console.warn('[usePriceMonitor] cycle failed', e);
      } finally {
        running.current = false;
      }
    };

    // Defer first network-heavy cycle so watchlist UI can paint quickly.
    const boot = setTimeout(() => {
      void (async () => {
        await requestLocalNotificationPermission();
        if (cancelled) return;
        await configureBackgroundFetch();
        if (!cancelled) await cycle(false);
      })();
    }, 4_000);

    const interval = setInterval(() => {
      void cycle(false);
    }, POLL_MS);

    const onAppState = (status: AppStateStatus) => {
      if (status === 'active') void cycle(false);
    };
    const sub = AppState.addEventListener('change', onAppState);

    return () => {
      cancelled = true;
      clearTimeout(boot);
      clearInterval(interval);
      sub.remove();
    };
  }, [qc]);
}
