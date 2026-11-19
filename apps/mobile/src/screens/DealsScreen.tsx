import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { AppDialog } from '../components/AppDialog';
import {
  useDealsQuery,
  useRemoveProductMutation,
} from '../hooks/useWatchlist';
import type { MainTabParamList, RootStackParamList } from '../app/navigation.types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Deals'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function DealsScreen({ navigation }: Props): React.JSX.Element {
  const theme = useTheme();
  const { data, isLoading, isRefetching, refetch } = useDealsQuery();
  const remove = useRemoveProductMutation();
  const [pendingRemove, setPendingRemove] = useState<TrackedProduct | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, padding: theme.space.lg }}>
      <Text
        style={{
          color: theme.colors.textMuted,
          marginBottom: theme.space.md,
          ...theme.typography.meta,
        }}
      >
        İlk fiyatın altına düşen ürünler
      </Text>
      {isLoading ? (
        <ActivityIndicator color={theme.colors.drop} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={theme.colors.drop}
            />
          }
          ListEmptyComponent={
            <Text style={{ color: theme.colors.textMuted }}>Şu an fırsat yok.</Text>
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
              if (id) remove.mutate(id);
            },
          },
        ]}
      />
    </View>
  );
}
