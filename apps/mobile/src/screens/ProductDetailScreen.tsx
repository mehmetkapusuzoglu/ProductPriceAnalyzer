import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PricePoint } from '@ppa/shared';
import { tryMoney } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { IntradayPriceChart } from '../features/charts/IntradayPriceChart';
import { DealBadge } from '../components/DealBadge';
import { TargetPriceSheet } from '../components/TargetPriceSheet';
import {
  useProductDetailQuery,
  useUpdateIntervalMutation,
  useUpdateTargetMutation,
} from '../hooks/useWatchlist';
import { openProductUrl } from '../services/linking';
import type { RootStackParamList } from '../app/navigation.types';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

export function ProductDetailScreen({ route }: Props): React.JSX.Element {
  const { productId } = route.params;
  const theme = useTheme();
  const { data, isLoading, error } = useProductDetailQuery(productId);
  const updateTarget = useUpdateTargetMutation(productId);
  const updateInterval = useUpdateIntervalMutation(productId);
  const [scrub, setScrub] = useState<PricePoint | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (isLoading || !data) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.bg,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {error ? (
          <Text style={{ color: theme.colors.danger }}>Ürün yüklenemedi</Text>
        ) : (
          <ActivityIndicator color={theme.colors.drop} />
        )}
      </View>
    );
  }

  const { product, insight, history } = data;
  const displayPrice = scrub?.price.amount ?? product.currentPrice.amount;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.bg }}
      contentContainerStyle={{ padding: theme.space.lg }}
    >
      <Text style={{ color: theme.colors.text, ...theme.typography.title }}>
        {product.title}
      </Text>
      <Text
        style={{
          color: theme.colors.textMuted,
          marginTop: 4,
          marginBottom: theme.space.md,
          ...theme.typography.meta,
        }}
      >
        {product.sourceId} · {product.sellerName ?? '—'}
      </Text>

      <DealBadge label={insight.label} />

      <Text
        style={{
          color: theme.colors.text,
          ...theme.typography.price,
          marginVertical: theme.space.md,
        }}
      >
        {displayPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
      </Text>

      <IntradayPriceChart
        points={history}
        initialPrice={product.initialPrice.amount}
        targetPrice={product.targetPrice?.amount}
        onScrub={setScrub}
      />

      <View style={{ marginTop: theme.space.xl, gap: 8 }}>
        <Text style={{ color: theme.colors.textMuted }}>
          7g: %{insight.vsAvg7dPct} · 30g: %{insight.vsAvg30dPct} · 90g: %
          {insight.vsAvg90dPct}
        </Text>
        {insight.suggestedTarget ? (
          <Text style={{ color: theme.colors.target }}>
            Önerilen hedef: {insight.suggestedTarget.amount.toLocaleString('tr-TR')} TL
          </Text>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
        <Action
          label="Hedef fiyat"
          color={theme.colors.target}
          onPress={() => setSheetOpen(true)}
        />
        <Action
          label="Kontrol: 1s"
          color={theme.colors.surface2}
          textColor={theme.colors.text}
          onPress={() => updateInterval.mutate('1h')}
        />
        <Action
          label="Kontrol: 3s"
          color={theme.colors.surface2}
          textColor={theme.colors.text}
          onPress={() => updateInterval.mutate('3h')}
        />
        <Action
          label="Kaynakta aç"
          color={theme.colors.drop}
          onPress={() => void openProductUrl(product.productUrl)}
        />
      </View>

      <TargetPriceSheet
        visible={sheetOpen}
        initial={product.targetPrice?.amount}
        onClose={() => setSheetOpen(false)}
        onSave={(amount) => {
          setSheetOpen(false);
          updateTarget.mutate(amount == null ? null : tryMoney(amount));
        }}
      />
    </ScrollView>
  );
}

function Action({
  label,
  color,
  textColor = '#fff',
  onPress,
}: {
  label: string;
  color: string;
  textColor?: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: color,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 8,
      }}
    >
      <Text style={{ color: textColor, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
