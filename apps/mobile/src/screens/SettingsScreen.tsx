import React from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import type { CheckInterval, ThemeMode } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { usePrefsStore } from '../store/prefsStore';
import { apiClient } from '../services/apiClient';
import { INTERVAL_LABELS } from '../features/settings/intervalLabels';
import { APP_DISPLAY_NAME } from '../brand';
import { radii } from '../theme/tokens';
import { hapticLight, hapticSelection } from '../utils/haptics';

const INTERVALS: CheckInterval[] = ['1h', '3h', '6h', '24h'];

const THEME_OPTIONS: { id: ThemeMode; label: string; hint: string }[] = [
  { id: 'system', label: 'Sistem', hint: 'Cihaz' },
  { id: 'light', label: 'Açık', hint: 'Gündüz' },
  { id: 'dark', label: 'Koyu', hint: 'Gece' },
];

export function SettingsScreen(): React.JSX.Element {
  const theme = useTheme();
  const prefs = usePrefsStore((s) => s.notificationPrefs);
  const themeMode = usePrefsStore((s) => s.themeMode);
  const defaultInterval = usePrefsStore((s) => s.defaultInterval);
  const setThemeMode = usePrefsStore((s) => s.setThemeMode);
  const setNotificationPrefs = usePrefsStore((s) => s.setNotificationPrefs);
  const setDefaultInterval = usePrefsStore((s) => s.setDefaultInterval);

  const patchPrefs = (patch: Partial<typeof prefs>) => {
    hapticSelection();
    setNotificationPrefs(patch);
    void apiClient.updatePrefs(patch).catch(() => undefined);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      contentContainerStyle={{
        paddingHorizontal: theme.space.lg,
        paddingTop: theme.space.md,
        paddingBottom: theme.space.xxl,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text
        style={{
          color: theme.colors.textMuted,
          ...theme.typography.meta,
          marginBottom: theme.space.lg,
        }}
      >
        Görünüm, kontrol sıklığı ve bildirim tercihleri
      </Text>

      <SectionLabel theme={theme}>Görünüm</SectionLabel>
      <Card theme={theme}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  hapticSelection();
                  setThemeMode(opt.id);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 8,
                  borderRadius: radii.md,
                  backgroundColor: active
                    ? theme.colors.target
                    : theme.colors.surface2,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.target : theme.colors.border,
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    color: active ? '#fff' : theme.colors.text,
                    fontWeight: '600',
                    fontSize: 14,
                  }}
                >
                  {opt.label}
                </Text>
                <Text
                  style={{
                    color: active ? 'rgba(255,255,255,0.75)' : theme.colors.textMuted,
                    fontSize: 11,
                    marginTop: 2,
                  }}
                >
                  {opt.hint}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionLabel theme={theme}>Kontrol aralığı</SectionLabel>
      <Card theme={theme}>
        <Text
          style={{
            color: theme.colors.textMuted,
            ...theme.typography.meta,
            marginBottom: theme.space.md,
          }}
        >
          Yeni ürünler için varsayılan fiyat kontrol sıklığı
        </Text>
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: theme.colors.surface2,
            borderRadius: radii.md,
            borderWidth: 1,
            borderColor: theme.colors.border,
            padding: 3,
            gap: 3,
          }}
        >
          {INTERVALS.map((i) => {
            const active = defaultInterval === i;
            return (
              <Pressable
                key={i}
                onPress={() => {
                  hapticSelection();
                  setDefaultInterval(i);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: radii.sm,
                  backgroundColor: active ? theme.colors.drop : 'transparent',
                  alignItems: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: active ? '#fff' : theme.colors.text,
                    fontWeight: active ? '700' : '500',
                    fontSize: 12,
                  }}
                >
                  {INTERVAL_LABELS[i]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionLabel theme={theme}>Bildirimler</SectionLabel>
      <Card theme={theme} padded={false}>
        <ToggleRow
          label="Sessiz saatler"
          description={`${prefs.quietStart} – ${prefs.quietEnd} arası bildirim yok`}
          value={prefs.quietHoursEnabled}
          onChange={(v) => patchPrefs({ quietHoursEnabled: v })}
          theme={theme}
        />
        <Divider theme={theme} />
        <ToggleRow
          label="Sabah özeti"
          description="Günün düşüşlerini tek bildirimde topla"
          value={prefs.morningDigest}
          onChange={(v) => patchPrefs({ morningDigest: v })}
          theme={theme}
        />
        <Divider theme={theme} />
        <ToggleRow
          label="İlk fiyat altı"
          description="Fiyat ilk görülen tutarın altına inince uyar"
          value={prefs.notifyOnBelowInitial}
          onChange={(v) => patchPrefs({ notifyOnBelowInitial: v })}
          theme={theme}
        />
        <Divider theme={theme} />
        <ToggleRow
          label="Hedef fiyat"
          description="Bellediğin hedefe ulaşınca hemen bildir"
          value={prefs.notifyOnTarget}
          onChange={(v) => patchPrefs({ notifyOnTarget: v })}
          theme={theme}
        />
        <Divider theme={theme} />
        <ToggleRow
          label="Pil tasarrufu"
          description="Kontrol aralığını uzatarak batarya kullanımını azalt"
          value={prefs.batterySaver}
          onChange={(v) => patchPrefs({ batterySaver: v })}
          theme={theme}
          last
        />
      </Card>

      <View
        style={{
          marginTop: theme.space.lg,
          padding: theme.space.md,
          borderRadius: radii.md,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Text
          style={{
            color: theme.colors.textMuted,
            ...theme.typography.meta,
            lineHeight: 18,
          }}
        >
          Fiyatlar ürün aralığına göre yerelde yenilenir; hedef veya ilk fiyat
          altına inince bildirim gösterilir. iOS arka plan uyanmaları sistem
          zamanlamasına bağlıdır. Sessiz saatlerde bildirim atlanır.
        </Text>
      </View>

      <Text
        style={{
          color: theme.colors.textMuted,
          textAlign: 'center',
          marginTop: theme.space.xl,
          fontSize: 12,
          opacity: 0.7,
        }}
      >
        {APP_DISPLAY_NAME} · v0.1.0
      </Text>
    </ScrollView>
  );
}

function SectionLabel({
  children,
  theme,
}: {
  children: React.ReactNode;
  theme: ReturnType<typeof useTheme>;
}): React.JSX.Element {
  return (
    <Text
      style={{
        color: theme.colors.textMuted,
        fontSize: 12,
        fontWeight: '600',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        marginBottom: theme.space.sm,
        marginLeft: 4,
      }}
    >
      {children}
    </Text>
  );
}

function Card({
  children,
  theme,
  padded = true,
}: {
  children: React.ReactNode;
  theme: ReturnType<typeof useTheme>;
  padded?: boolean;
}): React.JSX.Element {
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: radii.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: padded ? theme.space.md : 0,
        marginBottom: theme.space.xl,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}

function Divider({
  theme,
}: {
  theme: ReturnType<typeof useTheme>;
}): React.JSX.Element {
  return (
    <View
      style={{
        height: StyleHairline,
        backgroundColor: theme.colors.border,
        marginLeft: theme.space.md,
      }}
    />
  );
}

const StyleHairline = 1;

function ToggleRow({
  label,
  description,
  value,
  onChange,
  theme,
  last = false,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
  theme: ReturnType<typeof useTheme>;
  last?: boolean;
}): React.JSX.Element {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: theme.space.md,
        paddingVertical: 14,
        paddingBottom: last ? 14 : 14,
        gap: 12,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            color: theme.colors.text,
            fontWeight: '600',
            fontSize: 15,
            marginBottom: 3,
          }}
        >
          {label}
        </Text>
        <Text
          style={{
            color: theme.colors.textMuted,
            fontSize: 12,
            lineHeight: 16,
          }}
        >
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          hapticLight();
          onChange(v);
        }}
        trackColor={{ true: theme.colors.drop, false: theme.colors.border }}
        thumbColor="#fff"
      />
    </View>
  );
}
