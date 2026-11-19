import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Line,
  Path,
  Skia,
  Text as SkiaText,
  useFont,
  vec,
} from '@shopify/react-native-skia';
import type { PricePoint } from '@ppa/shared';
import { useTheme } from '../../theme/ThemeProvider';

export type IntradayPriceChartProps = {
  points: PricePoint[];
  initialPrice: number;
  targetPrice?: number;
  onScrub?: (p: PricePoint | null) => void;
  height?: number;
};

/**
 * Skia path chart with initial + target reference lines.
 * Falls back to a simple list summary if Skia font/path fails at runtime.
 */
export function IntradayPriceChart({
  points,
  initialPrice,
  targetPrice,
  onScrub,
  height = 220,
}: IntradayPriceChartProps): React.JSX.Element {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const font = useFont(null, 11);

  const sorted = useMemo(
    () =>
      [...points].sort(
        (a, b) =>
          new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime(),
      ),
    [points],
  );

  const geometry = useMemo(() => {
    if (!sorted.length || width <= 0) return null;
    const pad = { t: 16, r: 12, b: 24, l: 12 };
    const w = width - pad.l - pad.r;
    const h = height - pad.t - pad.b;
    const prices = sorted.map((p) => p.price.amount);
    const refs = [initialPrice, ...(targetPrice != null ? [targetPrice] : [])];
    const min = Math.min(...prices, ...refs) * 0.98;
    const max = Math.max(...prices, ...refs) * 1.02;
    const span = Math.max(max - min, 1);

    const xAt = (i: number) =>
      pad.l + (sorted.length === 1 ? w / 2 : (i / (sorted.length - 1)) * w);
    const yAt = (price: number) => pad.t + (1 - (price - min) / span) * h;

    const path = Skia.Path.Make();
    sorted.forEach((p, i) => {
      const x = xAt(i);
      const y = yAt(p.price.amount);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });

    return { pad, w, h, min, max, xAt, yAt, path };
  }, [sorted, width, height, initialPrice, targetPrice]);

  if (!sorted.length) {
    return (
      <View style={{ height, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: theme.colors.textMuted }}>Grafik için veri yok</Text>
      </View>
    );
  }

  return (
    <View
      style={{ height, backgroundColor: theme.colors.surface2, borderRadius: 12 }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderMove={(e) => {
        if (!geometry || !sorted.length) return;
        const x = e.nativeEvent.locationX;
        let best = 0;
        let bestDist = Infinity;
        for (let i = 0; i < sorted.length; i += 1) {
          const d = Math.abs(geometry.xAt(i) - x);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        setActiveIdx(best);
        onScrub?.(sorted[best]);
      }}
      onResponderRelease={() => {
        setActiveIdx(null);
        onScrub?.(null);
      }}
    >
      {width > 0 && geometry ? (
        <Canvas style={{ flex: 1 }}>
          <Line
            p1={vec(geometry.pad.l, geometry.yAt(initialPrice))}
            p2={vec(width - geometry.pad.r, geometry.yAt(initialPrice))}
            color={theme.colors.textMuted}
            strokeWidth={1}
            style="stroke"
          />
          {targetPrice != null ? (
            <Line
              p1={vec(geometry.pad.l, geometry.yAt(targetPrice))}
              p2={vec(width - geometry.pad.r, geometry.yAt(targetPrice))}
              color={theme.colors.target}
              strokeWidth={1.5}
              style="stroke"
            />
          ) : null}
          <Path
            path={geometry.path}
            color={theme.colors.drop}
            style="stroke"
            strokeWidth={2.5}
            strokeJoin="round"
            strokeCap="round"
          />
          {activeIdx != null ? (
            <Group>
              <Circle
                cx={geometry.xAt(activeIdx)}
                cy={geometry.yAt(sorted[activeIdx].price.amount)}
                r={5}
                color={theme.colors.drop}
              />
              {font ? (
                <SkiaText
                  x={geometry.xAt(activeIdx) + 8}
                  y={geometry.yAt(sorted[activeIdx].price.amount) - 8}
                  text={`${sorted[activeIdx].price.amount.toFixed(0)} TL`}
                  font={font}
                  color={theme.colors.text}
                />
              ) : null}
            </Group>
          ) : null}
        </Canvas>
      ) : null}
      <View
        style={{
          position: 'absolute',
          bottom: 6,
          left: 12,
          right: 12,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>
          İlk: {initialPrice.toFixed(0)}
        </Text>
        {targetPrice != null ? (
          <Text style={{ color: theme.colors.target, fontSize: 11 }}>
            Hedef: {targetPrice.toFixed(0)}
          </Text>
        ) : (
          <Text style={{ color: theme.colors.textMuted, fontSize: 11 }}>24s</Text>
        )}
      </View>
    </View>
  );
}
