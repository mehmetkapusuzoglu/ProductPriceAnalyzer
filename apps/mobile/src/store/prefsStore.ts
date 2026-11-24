import { create } from 'zustand/react';
import {
  DEFAULT_NOTIFICATION_PREFS,
  type CheckInterval,
  type NotificationPrefs,
  type ThemeMode,
} from '@ppa/shared';
import { mmkvGetJson, mmkvKeys, mmkvSetJson } from '../services/mmkv';

interface PersistedPrefs {
  themeMode: ThemeMode;
  notificationPrefs: NotificationPrefs;
  defaultInterval: CheckInterval;
}

const DEFAULT_PREFS: PersistedPrefs = {
  themeMode: 'system',
  notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  defaultInterval: '3h',
};

function readPersisted(): PersistedPrefs {
  try {
    return mmkvGetJson<PersistedPrefs>(mmkvKeys.prefs, DEFAULT_PREFS);
  } catch (e) {
    console.warn('[prefsStore] failed to read prefs', e);
    return DEFAULT_PREFS;
  }
}

interface PrefsState extends PersistedPrefs {
  setThemeMode: (mode: ThemeMode) => void;
  setNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  setDefaultInterval: (interval: CheckInterval) => void;
}

function persist(state: PrefsState): void {
  try {
    mmkvSetJson(mmkvKeys.prefs, {
      themeMode: state.themeMode,
      notificationPrefs: state.notificationPrefs,
      defaultInterval: state.defaultInterval,
    } satisfies PersistedPrefs);
  } catch (e) {
    console.warn('[prefsStore] failed to persist prefs', e);
  }
}

export const usePrefsStore = create<PrefsState>((set, get) => ({
  ...readPersisted(),
  setThemeMode: (themeMode) => {
    set({ themeMode });
    persist(get());
  },
  setNotificationPrefs: (patch) => {
    set({
      notificationPrefs: { ...get().notificationPrefs, ...patch },
    });
    persist(get());
  },
  setDefaultInterval: (defaultInterval) => {
    set({ defaultInterval });
    persist(get());
  },
}));
