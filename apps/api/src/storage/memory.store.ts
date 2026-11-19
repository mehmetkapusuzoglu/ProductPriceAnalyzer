import { Injectable } from '@nestjs/common';
import {
  DEFAULT_NOTIFICATION_PREFS,
  MOCK_HISTORY,
  MOCK_PRODUCTS,
  type NotificationPrefs,
  type PricePoint,
  type TrackedProduct,
} from '@ppa/shared';

export interface DeviceRecord {
  deviceId: string;
  platform: 'ios' | 'android';
  pushToken?: string;
  prefs: NotificationPrefs;
}

/**
 * In-memory stand-in for PostgreSQL. Structure mirrors real tables so
 * swapping to TypeORM/Prisma later is straightforward.
 */
@Injectable()
export class MemoryStore {
  readonly products = new Map<string, TrackedProduct>();
  readonly history = new Map<string, PricePoint[]>();
  readonly devices = new Map<string, DeviceRecord>();
  /** deviceId -> productIds */
  readonly watchlists = new Map<string, Set<string>>();

  constructor() {
    for (const p of MOCK_PRODUCTS) {
      this.products.set(p.id, { ...p });
      this.history.set(p.id, [...(MOCK_HISTORY[p.id] ?? [])]);
    }
  }

  ensureDeviceWatchlist(deviceId: string): Set<string> {
    let set = this.watchlists.get(deviceId);
    if (!set) {
      set = new Set(MOCK_PRODUCTS.map((p) => p.id));
      this.watchlists.set(deviceId, set);
    }
    return set;
  }

  getOrCreateDevice(
    deviceId: string,
    platform: 'ios' | 'android',
  ): DeviceRecord {
    let device = this.devices.get(deviceId);
    if (!device) {
      device = {
        deviceId,
        platform,
        prefs: { ...DEFAULT_NOTIFICATION_PREFS },
      };
      this.devices.set(deviceId, device);
      this.ensureDeviceWatchlist(deviceId);
    }
    return device;
  }
}
