import React, { useRef } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { dropPercent, isTargetHit, type TrackedProduct } from '@ppa/shared';
import { useTheme } from '../theme/ThemeProvider';
import { openProductUrl } from '../services/linking';
import { DealBadge } from './DealBadge';
import { radii } from '../theme/tokens';
import { hapticLight } from '../utils/haptics';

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
  onPress: () => void;
  onRequestUnfollow?: (product: TrackedProduct) => void;
}

function nearTargetProgress(product: TrackedProduct): number | null {
  if (!product.targetPrice || product.targetPrice.amount <= 0) return null;
  const target = product.targetPrice.amount;
  const initial = product.initialPrice.amount;
  const current = product.currentPrice.amount;
  if (current <= target) return 1;
  const span = initial - target;
  if (span <= 0) return null;
  return Math.min(1, Math.max(0, (initial - current) / span));
}

export function PriceCard({
  product,
  onPress,
  onRequestUnfollow,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const drop = dropPercent(product.initialPrice, product.currentPrice);
  const swipeRef = useRef<Swipeable>(null);
  const progress = nearTargetProgress(product);
  const hit = isTargetHit(product);
  const near = progress != null && progress >= 0.7 && !hit;
  const borderColor = hit
    ? theme.colors.drop
    : near
      ? theme.colors.nearTarget
      : theme.colors.border;

  const renderRightActions = () => (
    <Pressable
      onPress={() => {
        swipeRef.current?.close();
        hapticLight();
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
      <Text
        style={{
          color: '#fff',
          fontWeight: '700',
          textAlign: 'center',
          paddingHorizontal: 8,
        }}
      >
        Takibi bırak
      </Text>
    </Pressable>
  );

  return (
    <Swipeable
      ref={swipeRef}
      friction={2}
      overshootRight={false}
      rightThreshold={40}
      enabled={Boolean(onRequestUnfollow)}
      renderRightActions={onRequestUnfollow ? renderRightActions : undefined}
    >
      <Pressable
        onPress={() => {
          hapticLight();
          onPress();
        }}
        style={{
          backgroundColor: theme.colors.surface,
          borderColor,
          borderWidth: hit || near ? 1.5 : 1,
          borderRadius: radii.lg,
          padding: theme.space.lg,
          marginBottom: theme.space.md,
          flexDirection: 'row',
          gap: theme.space.md,
        }}
      >
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: radii.md,
              backgroundColor: theme.colors.surface2,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {product.imageUrl ? (
              <Image
                source={{ uri: product.imageUrl }}
                style={{ width: 72, height: 72 }}
                resizeMode="cover"
              />
            ) : (
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontWeight: '700',
                  fontSize: 18,
                }}
              >
                {SOURCE_LABEL[product.sourceId].slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 4,
                gap: 8,
              }}
            >
              <Text
                style={{
                  color: theme.colors.textMuted,
                  flex: 1,
                  ...theme.typography.meta,
                }}
                numberOfLines={1}
              >
                {SOURCE_LABEL[product.sourceId]}
                {product.sellerName ? ` · ${product.sellerName}` : ''}
              </Text>
              <DealBadge dropPct={drop} />
            </View>

            <Text
              numberOfLines={2}
              style={{
                color: theme.colors.text,
                ...theme.typography.body,
                fontWeight: '600',
                marginBottom: 8,
              }}
            >
              {product.title}
            </Text>

            <Text style={{ color: theme.colors.text, ...theme.typography.priceSm }}>
              {product.currentPrice.amount.toLocaleString('tr-TR', {
                minimumFractionDigits: 2,
              })}{' '}
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '500',
                  color: theme.colors.textMuted,
                  fontFamily: undefined,
                }}
              >
                TL
              </Text>
            </Text>

            <Text
              style={{
                color: theme.colors.textMuted,
                marginTop: 4,
                ...theme.typography.meta,
              }}
            >
              İlk: {product.initialPrice.amount.toLocaleString('tr-TR')} TL
              {product.targetPrice
                ? ` · Hedef: ${product.targetPrice.amount.toLocaleString('tr-TR')} TL`
                : ''}
            </Text>

            {hit ? (
              <Text
                style={{
                  color: theme.colors.drop,
                  marginTop: 6,
                  fontWeight: '700',
                  fontSize: 12,
                }}
              >
                Hedefe ulaşıldı
              </Text>
            ) : near && progress != null ? (
              <View style={{ marginTop: 8 }}>
                <Text
                  style={{
                    color: theme.colors.nearTarget,
                    fontWeight: '600',
                    fontSize: 12,
                    marginBottom: 4,
                  }}
                >
                  Hedefe yakın · %{Math.round(progress * 100)}
                </Text>
                <View
                  style={{
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: theme.colors.surface2,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${Math.round(progress * 100)}%`,
                      height: '100%',
                      backgroundColor: theme.colors.nearTarget,
                    }}
                  />
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                hapticLight();
                void openProductUrl(product.productUrl);
              }}
              hitSlop={8}
              style={{ marginTop: theme.space.sm }}
            >
              <Text style={{ color: theme.colors.target, fontWeight: '600' }}>
                Kaynakta aç
              </Text>
            </Pressable>
          </View>
      </Pressable>
    </Swipeable>
  );
}
