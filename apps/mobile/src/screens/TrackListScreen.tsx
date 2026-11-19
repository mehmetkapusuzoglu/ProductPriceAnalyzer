import React, { useLayoutEffect, useState } from 'react';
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
import type { TrackedProduct } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { PriceCard } from '../components/PriceCard';
import { ClipboardCatcherCard } from '../components/ClipboardCatcherCard';
import { AppDialog } from '../components/AppDialog';
import {
  useRemoveProductMutation,
  useWatchlistQuery,
} from '../hooks/useWatchlist';
import { useFiltersStore } from '../store/filtersStore';
import type { MainTabParamList, RootStackParamList } from '../app/navigation.types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Track'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function TrackListScreen({ navigation }: Props): React.JSX.Element {
  const theme = useTheme();
  const { data, isLoading, isRefetching, refetch, error } = useWatchlistQuery();
  const active = useFiltersStore((s) => s.active);
  const remove = useRemoveProductMutation();
  const [pendingRemove, setPendingRemove] = useState<TrackedProduct | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 12, marginRight: 4 }}>
          <Pressable onPress={() => navigation.navigate('Filters')}>
            <Text style={{ color: theme.colors.target, fontWeight: '600' }}>
              Filtre{active.length ? ` (${active.length})` : ''}
            </Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('AddProduct')}>
            <Text style={{ color: theme.colors.drop, fontWeight: '600' }}>+ Ekle</Text>
          </Pressable>
        </View>
      ),
    });
  }, [navigation, theme, active.length]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <FlatList
        contentContainerStyle={{ padding: theme.space.lg }}
        data={data ?? []}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={theme.colors.drop}
          />
        }
        ListHeaderComponent={
          <ClipboardCatcherCard
            onAdd={(url) => navigation.navigate('AddProduct', { url })}
          />
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator color={theme.colors.drop} />
          ) : (
            <Text style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
              {error ? 'Liste yüklenemedi — mock’a düşüldü olabilir.' : 'Henüz ürün yok.'}
            </Text>
          )
        }
        renderItem={({ item, index }) => (
          <PriceCard
            product={item}
            index={index}
            onPress={() =>
              navigation.navigate('ProductDetail', { productId: item.id })
            }
            onRequestUnfollow={setPendingRemove}
          />
        )}
      />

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
              if (id) remove.mutate(id);
            },
          },
        ]}
      />
    </View>
  );
}
