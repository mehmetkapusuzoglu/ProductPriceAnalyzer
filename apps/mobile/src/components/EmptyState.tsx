import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';

type Props = {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: Props): React.JSX.Element {
  const theme = useTheme();
  return (
    <View
      style={{
        paddingVertical: theme.space.xxl,
        paddingHorizontal: theme.space.lg,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: 56,
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.colors.drop,
          marginBottom: theme.space.lg,
          opacity: 0.85,
        }}
      />
      <Text
        style={{
          color: theme.colors.text,
          textAlign: 'center',
          marginBottom: theme.space.sm,
          ...theme.typography.title,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: theme.colors.textMuted,
          textAlign: 'center',
          lineHeight: 22,
          ...theme.typography.body,
        }}
      >
        {body}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={{
            marginTop: theme.space.xl,
            backgroundColor: theme.colors.drop,
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: radii.md,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
