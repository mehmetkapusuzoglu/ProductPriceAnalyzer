import React, { type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Dimmed full-screen backdrop + trimmed bottom sheet.
 * Fixes Android transparentModal glitches from marginTop/native headers.
 */
export function SheetScaffold({ title, onClose, children }: Props): React.JSX.Element {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kapat"
        onPress={onClose}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
        }}
      />
      <View
        style={{
          backgroundColor: theme.colors.bg,
          borderTopLeftRadius: radii.sheet,
          borderTopRightRadius: radii.sheet,
          overflow: 'hidden',
          maxHeight: '92%',
          paddingBottom: Math.max(insets.bottom, theme.space.lg),
        }}
      >
        <View
          style={{
            alignItems: 'center',
            paddingTop: theme.space.sm,
            backgroundColor: theme.colors.surface,
          }}
        >
          <View
            style={{
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.colors.border,
              marginBottom: theme.space.sm,
            }}
          />
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: theme.space.lg,
              paddingBottom: theme.space.md,
            }}
          >
            <Pressable onPress={onClose} hitSlop={12} style={{ paddingVertical: 4, minWidth: 56 }}>
              <Text style={{ color: theme.colors.target, fontWeight: '600' }}>Kapat</Text>
            </Pressable>
            <Text
              style={{
                flex: 1,
                textAlign: 'center',
                color: theme.colors.text,
                fontSize: 17,
                fontWeight: '600',
              }}
            >
              {title}
            </Text>
            <View style={{ minWidth: 56 }} />
          </View>
        </View>
        <View style={{ paddingHorizontal: theme.space.lg, paddingTop: theme.space.md }}>
          {children}
        </View>
      </View>
    </View>
  );
}
