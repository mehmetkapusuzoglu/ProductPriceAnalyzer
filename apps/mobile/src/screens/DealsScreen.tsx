import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { dropPercent, type TrackedProduct } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { PriceCard } from '../components/PriceCard';
import { AppDialog } from '../components/AppDialog';
import { EmptyState } from '../components/EmptyState';
import {
  useDealsQuery,
  useRemoveProductMutation,
  useWatchlistQuery,
} from '../hooks/useWatchlist';
import type { MainTabParamList, RootStackParamList } from '../app/navigation.types';
import { radii } from '../theme/tokens';
import {
  closestToTarget,
  todayDrops,
  totalSavings,
} from '../utils/dealStory';
import { hapticLight } from '../utils/haptics';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Deals'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function DealsScreen({ navigation }: Props): React.JSX.Element {
  const theme = useTheme();
  const deals = useDealsQuery();
  const watchlist = useWatchlistQuery();
  const remove = useRemoveProductMutation();
  const [pendingRemove, setPendingRemove] = useState<TrackedProduct | null>(null);

  const all = watchlist.data ?? [];
  const dealItems = deals.data ?? [];

  const story = useMemo(() => {
    const savings = totalSavings(dealItems);
    const today = todayDrops(dealItems);
    const closest = closestToTarget(all, 3);
    return { savings, today, closest };
  }, [dealItems, all]);

  const header = (
    <View style={{ marginBottom: theme.space.md, gap: theme.space.md }}>
      <Text style={{ color: theme.colors.textMuted, ...theme.typography.meta }}>
        İlk fiyatın altına inenler ve hedefe en yakınlar
      </Text>

      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: radii.lg,
          borderWidth: 1,
          borderColor: theme.colors.border,
          padding: theme.space.lg,
          gap: 10,
        }}
      >
        <Text style={{ color: theme.colors.textMuted, ...theme.typography.meta }}>
          Toplam düşüş (takip ettiğin fırsatlar)
        </Text>
        <Text style={{ color: theme.colors.drop, ...theme.typography.price }}>
          {story.savings.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}{' '}
          <Text style={{ fontSize: 16, color: theme.colors.textMuted }}>TL</Text>
        </Text>
        <Text style={{ color: theme.colors.textMuted, ...theme.typography.meta }}>
          Bugün düşen: {story.today.length} · Aktif fırsat: {dealItems.length}
        </Text>
      </View>

      {story.closest.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text
            style={{
              color: theme.colors.text,
              ...theme.typography.body,
              fontWeight: '700',
            }}
          >
            Hedefe en yakın
          </Text>
          {story.closest.map((row) => {
            const pct = Math.round(row.progress * 100);
            return (
              <Pressable
                key={row.product.id}
                onPress={() => {
                  hapticLight();
                  navigation.navigate('ProductDetail', {
                    productId: row.product.id,
                  });
                }}
                style={{
                  backgroundColor: theme.colors.surface2,
                  borderRadius: radii.md,
                  padding: theme.space.md,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ color: theme.colors.text, fontWeight: '600' }}
                >
                  {row.product.title}
                </Text>
                <Text
                  style={{
                    color: theme.colors.textMuted,
                    marginTop: 4,
                    ...theme.typography.meta,
                  }}
                >
                  {row.gapAmount <= 0
                    ? 'Hedefte veya altında'
                    : `Hedefe ${row.gapAmount.toLocaleString('tr-TR')} TL`}
                  {' · '}
                  %{pct}
                </Text>
                <View
                  style={{
                    marginTop: 8,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: theme.colors.surface,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      backgroundColor:
                        row.gapAmount <= 0
                          ? theme.colors.drop
                          : theme.colors.nearTarget,
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {story.today.length > 0 ? (
        <Text
          style={{
            color: theme.colors.text,
            marginTop: 4,
            ...theme.typography.body,
            fontWeight: '700',
          }}
        >
          Bugün düşenler
        </Text>
      ) : (
        <Text
          style={{
            color: theme.colors.text,
            marginTop: 4,
            ...theme.typography.body,
            fontWeight: '700',
          }}
        >
          Tüm fırsatlar
        </Text>
      )}
    </View>
  );

  const listData =
    story.today.length > 0
      ? story.today
      : dealItems.slice().sort(
          (a, b) =>
            dropPercent(b.initialPrice, b.currentPrice) -
            dropPercent(a.initialPrice, a.currentPrice),
        );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      {deals.isLoading ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={theme.colors.drop} />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: theme.space.lg, flexGrow: 1 }}
          data={listData}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={header}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={deals.isRefetching}
              onRefresh={() => void deals.refetch()}
              tintColor={theme.colors.drop}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Henüz fırsat yok"
              body="Fiyatı ilk alışından düşen ürünler burada toplanır. Takibe birkaç ürün ekle, düşüşleri burada kutlarız."
              actionLabel="Takibe ürün ekle"
              onAction={() => navigation.navigate('AddProduct')}
            />
          }
          renderItem={({ item }) => (
            <PriceCard
              product={item}
              onPress={() =>
                navigation.navigate('ProductDetail', { productId: item.id })
              }
              onRequestUnfollow={setPendingRemove}
            />
          )}
        />
      )}

      <AppDialog
        visible={pendingRemove != null}
        title="Takibi bırak"
        message={
          pendingRemove
            ? `“${pendingRemove.title}” takipten çıkarılsın mı?`
            : ''
        }
        onRequestClose={() => setPendingRemove(null)}
        actions={[
          {
            label: 'Vazgeç',
            variant: 'ghost',
            onPress: () => setPendingRemove(null),
          },
          {
            label: 'Bırak',
            variant: 'danger',
            onPress: () => {
              const id = pendingRemove?.id;
              setPendingRemove(null);
              hapticLight();
              if (id) remove.mutate(id);
            },
          },
        ]}
      />
    </View>
  );
}
