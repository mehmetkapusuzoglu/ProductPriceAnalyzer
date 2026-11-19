import React, { useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { dropPercent, type TrackedProduct } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { openProductUrl } from '../services/linking';
import { DealBadge } from './DealBadge';
import { motion, radii } from '../theme/tokens';

const SOURCE_LABEL: Record<TrackedProduct['sourceId'], string> = {
  trendyol: 'Trendyol',
  hepsiburada: 'Hepsiburada',
  amazon_tr: 'Amazon TR',
  n11: 'N11',
  teknosa: 'Teknosa',
  other: 'Diğer',
};

interface Props {
  product: TrackedProduct;
  index?: number;
  onPress: () => void;
  onRequestUnfollow?: (product: TrackedProduct) => void;
}

export function PriceCard({
  product,
  index = 0,
  onPress,
  onRequestUnfollow,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const drop = dropPercent(product.initialPrice, product.currentPrice);
  const swipeRef = useRef<Swipeable>(null);

  const renderRightActions = () => (
    <Pressable
      onPress={() => {
        swipeRef.current?.close();
        onRequestUnfollow?.(product);
      }}
      style={{
        backgroundColor: theme.colors.danger,
        justifyContent: 'center',
        alignItems: 'center',
        width: 112,
        marginBottom: theme.space.md,
        borderRadius: radii.lg,
        marginLeft: theme.space.sm,
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center', paddingHorizontal: 8 }}>
        Takibi bırak
      </Text>
    </Pressable>
  );

  return (
    <Animated.View entering={FadeInDown.delay(index * 40).duration(motion.base)}>
      <Swipeable
        ref={swipeRef}
        friction={2}
        overshootRight={false}
        rightThreshold={40}
        enabled={Boolean(onRequestUnfollow)}
        renderRightActions={onRequestUnfollow ? renderRightActions : undefined}
      >
        <Pressable
          onPress={onPress}
          style={{
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: theme.space.lg,
            marginBottom: theme.space.md,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: theme.space.sm,
            }}
          >
            <Text style={{ color: theme.colors.textMuted, ...theme.typography.meta }}>
              {SOURCE_LABEL[product.sourceId]}
              {product.sellerName ? ` · ${product.sellerName}` : ''}
            </Text>
            <DealBadge dropPct={drop} />
          </View>

          <Text
            numberOfLines={2}
            style={{ color: theme.colors.text, ...theme.typography.body, marginBottom: 8 }}
          >
            {product.title}
          </Text>

          <Text style={{ color: theme.colors.text, ...theme.typography.price }}>
            {product.currentPrice.amount.toLocaleString('tr-TR', {
              minimumFractionDigits: 2,
            })}{' '}
            <Text style={{ fontSize: 14, fontWeight: '500', color: theme.colors.textMuted }}>
              TL
            </Text>
          </Text>

          <Text style={{ color: theme.colors.textMuted, marginTop: 4, ...theme.typography.meta }}>
            İlk: {product.initialPrice.amount.toLocaleString('tr-TR')} TL
            {product.targetPrice
              ? ` · Hedef: ${product.targetPrice.amount.toLocaleString('tr-TR')} TL`
              : ''}
          </Text>

          <Pressable
            onPress={() => void openProductUrl(product.productUrl)}
            hitSlop={8}
            style={{ marginTop: theme.space.sm }}
          >
            <Text style={{ color: theme.colors.target, fontWeight: '600' }}>
              Kaynakta aç
            </Text>
          </Pressable>
        </Pressable>
      </Swipeable>
    </Animated.View>
  );
}
