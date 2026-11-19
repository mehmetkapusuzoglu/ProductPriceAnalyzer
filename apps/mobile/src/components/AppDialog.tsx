import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';

export interface AppDialogAction {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
}

interface Props {
  visible: boolean;
  title: string;
  message: string;
  actions?: AppDialogAction[];
  onRequestClose: () => void;
}

/** Soft-cornered in-app dialog (replaces sharp native Alert). */
export function AppDialog({
  visible,
  title,
  message,
  actions,
  onRequestClose,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const buttons: AppDialogAction[] =
    actions && actions.length > 0
      ? actions
      : [{ label: 'Tamam', variant: 'primary', onPress: onRequestClose }];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
      statusBarTranslucent
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.55)',
          justifyContent: 'center',
          paddingHorizontal: theme.space.xl,
        }}
      >
        <View
          style={{
            backgroundColor: theme.colors.surface,
            borderRadius: radii.sheet,
            padding: theme.space.xl,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <Text
            style={{
              color: theme.colors.text,
              fontSize: 18,
              fontWeight: '700',
              marginBottom: theme.space.sm,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              color: theme.colors.textMuted,
              ...theme.typography.body,
              lineHeight: 22,
              marginBottom: theme.space.xl,
            }}
          >
            {message}
          </Text>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            {buttons.map((action) => {
              const variant = action.variant ?? 'ghost';
              const bg =
                variant === 'primary'
                  ? theme.colors.drop
                  : variant === 'danger'
                    ? theme.colors.danger
                    : 'transparent';
              const color =
                variant === 'ghost' ? theme.colors.target : '#FFFFFF';
              return (
                <Pressable
                  key={action.label}
                  onPress={() => {
                    action.onPress?.();
                    if (!action.onPress) onRequestClose();
                  }}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: radii.md,
                    backgroundColor: bg,
                    borderWidth: variant === 'ghost' ? 1 : 0,
                    borderColor: theme.colors.border,
                  }}
                >
                  <Text style={{ color, fontWeight: '700' }}>{action.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
