import { create } from 'zustand';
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

const persisted = mmkvGetJson<PersistedPrefs>(mmkvKeys.prefs, {
  themeMode: 'system',
  notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
  defaultInterval: '3h',
});

interface PrefsState extends PersistedPrefs {
  setThemeMode: (mode: ThemeMode) => void;
  setNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  setDefaultInterval: (interval: CheckInterval) => void;
}

function persist(state: PrefsState): void {
  mmkvSetJson(mmkvKeys.prefs, {
    themeMode: state.themeMode,
    notificationPrefs: state.notificationPrefs,
    defaultInterval: state.defaultInterval,
  } satisfies PersistedPrefs);
}

export const usePrefsStore = create<PrefsState>((set, get) => ({
  ...persisted,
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
