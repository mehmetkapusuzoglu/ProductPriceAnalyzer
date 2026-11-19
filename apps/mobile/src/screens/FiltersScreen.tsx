import React from 'react';
import { Pressable, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { FilterChip } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';
import { useFiltersStore } from '../store/filtersStore';
import { SheetScaffold } from '../components/SheetScaffold';
import type { RootStackParamList } from '../app/navigation.types';

const CHIPS: { id: FilterChip; label: string }[] = [
  { id: 'belowInitial', label: 'İlk fiyatın altında' },
  { id: 'targetHit', label: 'Hedefe ulaşanlar' },
];

type Props = NativeStackScreenProps<RootStackParamList, 'Filters'>;

export function FiltersScreen({ navigation }: Props): React.JSX.Element {
  const theme = useTheme();
  const active = useFiltersStore((s) => s.active);
  const toggle = useFiltersStore((s) => s.toggle);
  const clear = useFiltersStore((s) => s.clear);

  return (
    <SheetScaffold title="Filtreler" onClose={() => navigation.goBack()}>
      <Text
        style={{
          color: theme.colors.textMuted,
          marginBottom: theme.space.lg,
          ...theme.typography.meta,
        }}
      >
        Liste filtreleri MMKV’de saklanır.
      </Text>
      {CHIPS.map((chip) => {
        const on = active.includes(chip.id);
        return (
          <Pressable
            key={chip.id}
            onPress={() => toggle(chip.id)}
            style={{
              padding: theme.space.lg,
              borderRadius: radii.md,
              marginBottom: theme.space.sm,
              backgroundColor: on ? theme.colors.drop : theme.colors.surface,
              borderWidth: 1,
              borderColor: on ? theme.colors.drop : theme.colors.border,
            }}
          >
            <Text style={{ color: on ? '#fff' : theme.colors.text, fontWeight: '600' }}>
              {chip.label}
            </Text>
          </Pressable>
        );
      })}
      <Pressable onPress={clear} style={{ marginTop: theme.space.lg, marginBottom: theme.space.xl }}>
        <Text style={{ color: theme.colors.danger, fontWeight: '600' }}>
          Filtreleri temizle
        </Text>
      </Pressable>
    </SheetScaffold>
  );
}
