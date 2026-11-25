type StorageLike = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string | number | boolean) => void;
  delete: (key: string) => void;
};

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getString: (key) => map.get(key),
    set: (key, value) => {
      map.set(key, String(value));
    },
    delete: (key) => {
      map.delete(key);
    },
  };
}

function createStorage(): StorageLike {
  try {
    // Lazy require so a missing native module does not break the JS bundle.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { MMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
    return new MMKV({ id: 'ppa-storage' });
  } catch (e) {
    console.warn('[mmkv] native module unavailable, using in-memory fallback', e);
    return createMemoryStorage();
  }
}

export const storage: StorageLike = createStorage();

export const mmkvKeys = {
  prefs: 'prefs.v1',
  filters: 'filters.v1',
  /** Tracked products — device-local source of truth. */
  watchlist: 'watchlist.v1',
  /** Prefix for per-product price history keys: `${prefix}${productId}`. */
  watchlistHistoryPrefix: 'watchlist.history.',
  lastClipboardHash: 'clipboard.lastHash',
  authToken: 'auth.accessToken',
  deviceId: 'auth.deviceId',
  queryCache: 'rq.cache.v1',
} as const;

export function mmkvGetJson<T>(key: string, fallback: T): T {
  const raw = storage.getString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mmkvSetJson(key: string, value: unknown): void {
  storage.set(key, JSON.stringify(value));
}
