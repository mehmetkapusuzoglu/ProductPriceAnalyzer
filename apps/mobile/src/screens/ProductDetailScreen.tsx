import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  InteractionManager,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CheckInterval, PricePoint } from '@ppa/shared';
import { tryMoney } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { IntradayPriceChart } from '../features/charts/IntradayPriceChart';
import { DealBadge } from '../components/DealBadge';
import { TargetPriceSheet } from '../components/TargetPriceSheet';
import { AppDialog } from '../components/AppDialog';
import { SuccessBurst } from '../components/SuccessBurst';
import {
  useProductDetailQuery,
  useUpdateIntervalMutation,
  useUpdateTargetMutation,
} from '../hooks/useWatchlist';
import { openProductUrl } from '../services/linking';
import type { RootStackParamList } from '../app/navigation.types';
import { hapticLight, hapticSuccess } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetail'>;

const INTERVALS: CheckInterval[] = ['1h', '3h', '6h', '24h'];

export function ProductDetailScreen({ route }: Props): React.JSX.Element {
  const { productId } = route.params;
  const theme = useTheme();
  const { data, isLoading, error } = useProductDetailQuery(productId);
  const updateTarget = useUpdateTargetMutation(productId);
  const updateInterval = useUpdateIntervalMutation(productId);
  const [scrub, setScrub] = useState<PricePoint | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [celebrateTarget, setCelebrateTarget] = useState<number | null>(null);
  const [chartReady, setChartReady] = useState(false);

  useEffect(() => {
    setChartReady(false);
    const task = InteractionManager.runAfterInteractions(() => {
      setChartReady(true);
    });
    return () => task.cancel();
  }, [productId]);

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
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: theme.colors.bg }}
        contentContainerStyle={{ padding: theme.space.lg }}
        keyboardShouldPersistTaps="handled"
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
          {displayPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}{' '}
          <Text style={{ fontSize: 16, color: theme.colors.textMuted, fontWeight: '500' }}>
            TL
          </Text>
        </Text>

        {chartReady && history.length > 0 ? (
          <IntradayPriceChart
            points={history}
            initialPrice={product.initialPrice.amount}
            targetPrice={product.targetPrice?.amount}
            onScrub={setScrub}
          />
        ) : (
          <View
            style={{
              height: 220,
              borderRadius: 14,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {!chartReady ? (
              <ActivityIndicator color={theme.colors.drop} />
            ) : (
              <Text style={{ color: theme.colors.textMuted }}>
                Grafik verisi yok
              </Text>
            )}
          </View>
        )}

        <View style={{ marginTop: theme.space.xl, gap: 8 }}>
          <Text style={{ color: theme.colors.textMuted }}>
            7g: %{insight.vsAvg7dPct} · 30g: %{insight.vsAvg30dPct} · 90g: %
            {insight.vsAvg90dPct}
          </Text>
          {product.targetPrice ? (
            <Text style={{ color: theme.colors.target }}>
              Hedef: {product.targetPrice.amount.toLocaleString('tr-TR')} TL
            </Text>
          ) : null}
          {insight.suggestedTarget ? (
            <Text style={{ color: theme.colors.target }}>
              Önerilen hedef:{' '}
              {insight.suggestedTarget.amount.toLocaleString('tr-TR')} TL
            </Text>
          ) : null}
        </View>

        <Text
          style={{
            color: theme.colors.textMuted,
            marginTop: 20,
            marginBottom: 8,
            ...theme.typography.meta,
          }}
        >
          Kontrol aralığı
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {INTERVALS.map((interval) => {
            const active = product.checkInterval === interval;
            return (
              <Action
                key={interval}
                label={interval}
                color={active ? theme.colors.drop : theme.colors.surface2}
                textColor={active ? '#fff' : theme.colors.text}
                disabled={updateInterval.isPending}
                onPress={() => {
                  hapticLight();
                  updateInterval.mutate(interval, {
                    onError: () =>
                      setDialog({
                        title: 'Kayıt başarısız',
                        message: 'Kontrol aralığı kaydedilemedi. Tekrar deneyin.',
                      }),
                  });
                }}
              />
            );
          })}
        </View>

        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}
        >
          <Action
            label="Hedef fiyat"
            color={theme.colors.target}
            disabled={updateTarget.isPending}
            onPress={() => {
              hapticLight();
              setSheetOpen(true);
            }}
          />
          <Action
            label="Kaynakta aç"
            color={theme.colors.drop}
            onPress={() => {
              hapticLight();
              void openProductUrl(product.productUrl);
            }}
          />
        </View>
      </ScrollView>

      <TargetPriceSheet
        visible={sheetOpen}
        initial={product.targetPrice?.amount}
        onClose={() => setSheetOpen(false)}
        onSave={(amount) => {
          setSheetOpen(false);
          if (amount == null) {
            hapticLight();
            updateTarget.mutate(null, {
              onError: () =>
                setDialog({
                  title: 'Kayıt başarısız',
                  message: 'Hedef fiyat kaldırılamadı. Tekrar deneyin.',
                }),
            });
            return;
          }
          updateTarget.mutate(tryMoney(amount), {
            onSuccess: () => {
              hapticSuccess();
              setCelebrateTarget(amount);
            },
            onError: () =>
              setDialog({
                title: 'Kayıt başarısız',
                message: 'Hedef fiyat kaydedilemedi. Tekrar deneyin.',
              }),
          });
        }}
      />

      <SuccessBurst
        visible={celebrateTarget != null}
        title="Hedef kaydedildi"
        message={
          celebrateTarget != null
            ? `${celebrateTarget.toLocaleString('tr-TR')} TL veya altına inince bildirim gelecek.`
            : ''
        }
        onDone={() => setCelebrateTarget(null)}
      />

      <AppDialog
        visible={dialog != null}
        title={dialog?.title ?? ''}
        message={dialog?.message ?? ''}
        onRequestClose={() => setDialog(null)}
        actions={[
          {
            label: 'Tamam',
            variant: 'primary',
            onPress: () => setDialog(null),
          },
        ]}
      />
    </>
  );
}

function Action({
  label,
  color,
  textColor = '#fff',
  onPress,
  disabled,
}: {
  label: string;
  color: string;
  textColor?: string;
  onPress: () => void;
  disabled?: boolean;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: color,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 8,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <Text style={{ color: textColor, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
