import { MMKV } from 'react-native-mmkv';

export const storage = new MMKV({ id: 'ppa-storage' });

export const mmkvKeys = {
  prefs: 'prefs.v1',
  filters: 'filters.v1',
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
