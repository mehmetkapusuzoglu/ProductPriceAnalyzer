import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { parseProductUrl } from '../services/linking';
import { mmkvKeys, storage } from '../services/mmkv';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radii } from '../theme/tokens';

interface Props {
  onAdd: (url: string) => void;
}

function hashUrl(url: string): string {
  let h = 0;
  for (let i = 0; i < url.length; i += 1) h = (h * 31 + url.charCodeAt(i)) >>> 0;
  return String(h);
}

export function ClipboardCatcherCard({ onAdd }: Props): React.JSX.Element | null {
  const theme = useTheme();
  const [caughtUrl, setCaughtUrl] = useState<string | null>(null);

  const scan = useCallback(async () => {
    try {
      const text = await Clipboard.getString();
      const parsed = parseProductUrl(text);
      if (!parsed) {
        setCaughtUrl(null);
        return;
      }
      const hash = hashUrl(parsed.url);
      const last = storage.getString(mmkvKeys.lastClipboardHash);
      if (last === hash) {
        setCaughtUrl(null);
        return;
      }
      setCaughtUrl(parsed.url);
    } catch {
      setCaughtUrl(null);
    }
  }, []);

  useEffect(() => {
    void scan();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void scan();
    });
    return () => sub.remove();
  }, [scan]);

  if (!caughtUrl) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(motion.base)}
      exiting={FadeOut.duration(motion.fast)}
      style={{
        backgroundColor: theme.colors.surface2,
        borderColor: theme.colors.drop,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: theme.space.lg,
        marginBottom: theme.space.lg,
      }}
    >
      <Text style={{ color: theme.colors.text, fontWeight: '600', marginBottom: 4 }}>
        Panodan link bulundu
      </Text>
      <Text
        numberOfLines={2}
        style={{ color: theme.colors.textMuted, ...theme.typography.meta, marginBottom: 12 }}
      >
        {caughtUrl}
      </Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable
          onPress={() => {
            storage.set(mmkvKeys.lastClipboardHash, hashUrl(caughtUrl));
            onAdd(caughtUrl);
            setCaughtUrl(null);
          }}
          style={{
            backgroundColor: theme.colors.drop,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 8,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '600' }}>Takibe ekle</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            storage.set(mmkvKeys.lastClipboardHash, hashUrl(caughtUrl));
            setCaughtUrl(null);
          }}
          style={{ paddingHorizontal: 14, paddingVertical: 10 }}
        >
          <Text style={{ color: theme.colors.textMuted }}>Yoksay</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
