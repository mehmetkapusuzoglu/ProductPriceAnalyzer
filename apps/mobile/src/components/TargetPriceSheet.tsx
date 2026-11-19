import React, { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { tryMoney } from '@ppa/shared';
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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.45)',
          justifyContent: 'flex-end',
        }}
      >
        <View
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
          <Text style={{ color: theme.colors.text, ...theme.typography.title, marginBottom: 12 }}>
            Hedef fiyat
          </Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder="örn. 7200"
            placeholderTextColor={theme.colors.textMuted}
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
                const n = Number(value.replace(',', '.'));
                if (!Number.isFinite(n) || n <= 0) return;
                onSave(tryMoney(n).amount);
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
              onPress={() => onSave(null)}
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
          <Pressable onPress={onClose} style={{ marginTop: 12, alignItems: 'center' }}>
            <Text style={{ color: theme.colors.textMuted }}>Vazgeç</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
