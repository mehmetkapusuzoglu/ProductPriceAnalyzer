import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import type { CheckInterval, ThemeMode } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { usePrefsStore } from '../store/prefsStore';
import { apiClient } from '../services/apiClient';

const INTERVALS: CheckInterval[] = ['1h', '3h', '6h', '24h'];
const THEMES: ThemeMode[] = ['system', 'light', 'dark'];

export function SettingsScreen(): React.JSX.Element {
  const theme = useTheme();
  const prefs = usePrefsStore((s) => s.notificationPrefs);
  const themeMode = usePrefsStore((s) => s.themeMode);
  const defaultInterval = usePrefsStore((s) => s.defaultInterval);
  const setThemeMode = usePrefsStore((s) => s.setThemeMode);
  const setNotificationPrefs = usePrefsStore((s) => s.setNotificationPrefs);
  const setDefaultInterval = usePrefsStore((s) => s.setDefaultInterval);

  const patchPrefs = (patch: Partial<typeof prefs>) => {
    setNotificationPrefs(patch);
    void apiClient.updatePrefs(patch).catch(() => undefined);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      contentContainerStyle={{ padding: theme.space.lg }}
    >
      <Section title="Tema" theme={theme}>
        <Row>
          {THEMES.map((m) => (
            <Chip
              key={m}
              label={m}
              active={themeMode === m}
              onPress={() => setThemeMode(m)}
              theme={theme}
            />
          ))}
        </Row>
      </Section>

      <Section title="Varsayılan kontrol aralığı" theme={theme}>
        <Row>
          {INTERVALS.map((i) => (
            <Chip
              key={i}
              label={i}
              active={defaultInterval === i}
              onPress={() => setDefaultInterval(i)}
              theme={theme}
            />
          ))}
        </Row>
      </Section>

      <Section title="Bildirimler" theme={theme}>
        <Toggle
          label="Sessiz saatler"
          value={prefs.quietHoursEnabled}
          onChange={(v) => patchPrefs({ quietHoursEnabled: v })}
          theme={theme}
        />
        <Text style={{ color: theme.colors.textMuted, marginBottom: 12 }}>
          {prefs.quietStart} – {prefs.quietEnd}
        </Text>
        <Toggle
          label="Sabah özeti"
          value={prefs.morningDigest}
          onChange={(v) => patchPrefs({ morningDigest: v })}
          theme={theme}
        />
        <Toggle
          label="İlk fiyat altı bildirimi"
          value={prefs.notifyOnBelowInitial}
          onChange={(v) => patchPrefs({ notifyOnBelowInitial: v })}
          theme={theme}
        />
        <Toggle
          label="Hedef fiyat bildirimi"
          value={prefs.notifyOnTarget}
          onChange={(v) => patchPrefs({ notifyOnTarget: v })}
          theme={theme}
        />
        <Toggle
          label="Pil tasarrufu (interval yükselt)"
          value={prefs.batterySaver}
          onChange={(v) => patchPrefs({ batterySaver: v })}
          theme={theme}
        />
      </Section>

      <Text style={{ color: theme.colors.textMuted, ...theme.typography.meta, marginTop: 8 }}>
        Android ve iOS’ta fiyat, ürün kontrol aralığına göre yerelde yenilenir;
        hedef veya ilk fiyat altına inince bildirim gösterilir. iOS arka plan
        uyanmaları sistemin Background Fetch zamanlamasına bağlıdır (genelde ≥15
        dk). Sessiz saatlerde bildirim atlanır; koşul sürerse sonraki kontrolde
        yeniden değerlendirilir.
      </Text>
    </ScrollView>
  );
}

function Section({
  title,
  children,
  theme,
}: {
  title: string;
  children: React.ReactNode;
  theme: ReturnType<typeof useTheme>;
}): React.JSX.Element {
  return (
    <View style={{ marginBottom: theme.space.xl }}>
      <Text
        style={{
          color: theme.colors.text,
          fontWeight: '600',
          marginBottom: theme.space.md,
        }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
  );
}

function Chip({
  label,
  active,
  onPress,
  theme,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  theme: ReturnType<typeof useTheme>;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: active ? theme.colors.target : theme.colors.surface,
        borderWidth: 1,
        borderColor: active ? theme.colors.target : theme.colors.border,
      }}
    >
      <Text style={{ color: active ? '#fff' : theme.colors.text }}>{label}</Text>
    </Pressable>
  );
}

function Toggle({
  label,
  value,
  onChange,
  theme,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  theme: ReturnType<typeof useTheme>;
}): React.JSX.Element {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
      }}
    >
      <Text style={{ color: theme.colors.text, flex: 1 }}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.colors.drop, false: theme.colors.border }}
      />
    </View>
  );
}
