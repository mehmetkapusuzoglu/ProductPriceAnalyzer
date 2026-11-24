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
import { EmptyState } from '../components/EmptyState';
import { AddIcon, FilterIcon } from '../components/icons/TabIcons';
import {
  useRemoveProductMutation,
  useWatchlistQuery,
} from '../hooks/useWatchlist';
import { useFiltersStore } from '../store/filtersStore';
import type { MainTabParamList, RootStackParamList } from '../app/navigation.types';
import { hapticLight, hapticWarning } from '../utils/haptics';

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
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            marginRight: 2,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              active.length ? `Filtreler, ${active.length} aktif` : 'Filtreler'
            }
            hitSlop={10}
            onPress={() => {
              hapticLight();
              navigation.navigate('Filters');
            }}
            style={{
              width: 40,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FilterIcon color={theme.colors.target} size={22} />
            {active.length > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  minWidth: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: theme.colors.drop,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 3,
                }}
              >
                <Text
                  style={{
                    color: '#fff',
                    fontSize: 9,
                    fontWeight: '700',
                    lineHeight: 11,
                  }}
                >
                  {active.length}
                </Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ürün ekle"
            hitSlop={10}
            onPress={() => {
              hapticLight();
              navigation.navigate('AddProduct');
            }}
            style={{
              width: 40,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AddIcon color={theme.colors.drop} size={24} />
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
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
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
            <EmptyState
              title={error ? 'Liste yüklenemedi' : 'Takip listen boş'}
              body={
                error
                  ? 'Bir sorun oluştu. Aşağıdan yenilemeyi dene veya yeni bir ürün ekle.'
                  : 'Beğendiğin ürünün linkini yapıştır; fiyat düşünce haberin olsun. İlk hedefini koyduğunda burası senin vitrinin olacak.'
              }
              actionLabel="Ürün ekle"
              onAction={() => {
                hapticLight();
                navigation.navigate('AddProduct');
              }}
            />
          )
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
              hapticWarning();
              if (id) remove.mutate(id);
            },
          },
        ]}
      />
    </View>
  );
}
