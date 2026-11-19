import React from 'react';
import { Text, View } from 'react-native';
import type { DealLabel } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';

const LABELS: Record<DealLabel, string> = {
  real_deal: 'Gerçek fırsat',
  near_avg: 'Ortalama civarı',
  expensive: 'Pahalı',
  insufficient_data: 'Yetersiz veri',
};

export function DealBadge({
  label,
  dropPct,
}: {
  label?: DealLabel;
  dropPct?: number;
}): React.JSX.Element | null {
  const theme = useTheme();
  if (!label && dropPct == null) return null;

  const isGood = (dropPct != null && dropPct > 0) || label === 'real_deal';
  const bg = isGood ? theme.colors.drop : theme.colors.surface2;
  const color = isGood ? '#fff' : theme.colors.textMuted;
  const text =
    dropPct != null
      ? `${dropPct > 0 ? '↓' : '↑'} %${Math.abs(dropPct).toFixed(1)}`
      : LABELS[label!];

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: bg,
        paddingHorizontal: theme.space.sm,
        paddingVertical: 4,
        borderRadius: 6,
      }}
    >
      <Text style={{ color, fontSize: 12, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}
