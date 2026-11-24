import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parseTurkishMoney, tryMoney } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';

interface Props {
  visible: boolean;
  initial?: number;
  onClose: () => void;
  onSave: (amount: number | null) => void;
}

export function TargetPriceSheet({
  visible,
  initial,
  onClose,
  onSave,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const [value, setValue] = useState(initial != null ? String(initial) : '');

  useEffect(() => {
    if (visible) {
      setValue(initial != null ? String(initial) : '');
    }
  }, [visible, initial]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.45)',
            justifyContent: 'flex-end',
          }}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: theme.colors.surface,
              padding: theme.space.xl,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: theme.colors.border,
                marginBottom: 16,
              }}
            />
            <Text
              style={{
                color: theme.colors.text,
                ...theme.typography.title,
                marginBottom: 12,
              }}
            >
              Hedef fiyat
            </Text>
            <TextInput
              value={value}
              onChangeText={setValue}
              keyboardType="decimal-pad"
              placeholder="örn. 7200"
              placeholderTextColor={theme.colors.textMuted}
              autoFocus
              style={{
                borderWidth: 1,
                borderColor: theme.colors.border,
                borderRadius: radii.md,
                padding: 12,
                color: theme.colors.text,
                marginBottom: 16,
                ...theme.typography.body,
              }}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  const amount = parseTurkishMoney(value);
                  if (amount == null || amount <= 0) return;
                  onSave(tryMoney(amount).amount);
                }}
                style={{
                  flex: 1,
                  backgroundColor: theme.colors.target,
                  padding: 14,
                  borderRadius: radii.md,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '600' }}>Kaydet</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onSave(null);
                }}
                style={{
                  padding: 14,
                  borderRadius: radii.md,
                  alignItems: 'center',
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text style={{ color: theme.colors.danger }}>Kaldır</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                onClose();
              }}
              style={{ marginTop: 12, alignItems: 'center' }}
            >
              <Text style={{ color: theme.colors.textMuted }}>Vazgeç</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
