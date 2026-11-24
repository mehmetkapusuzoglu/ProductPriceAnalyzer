import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { APP_DISPLAY_NAME } from '../brand';

const SCAN_RED = '#FF1A1A';
const SCAN_HOT = '#FF6B4A';
const DIM = '#5C6675';

type Props = {
  text?: string;
  fontSize?: number;
};

/**
 * Classic Knight Rider / KITT scanner: a bright red highlight sweeps
 * across the brand letters, then reverses.
 */
export function KnightRiderTitle({
  text = APP_DISPLAY_NAME,
  fontSize = 20,
}: Props): React.JSX.Element {
  const chars = Array.from(text);
  const progress = useSharedValue(0);
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused) {
      cancelAnimation(progress);
      return;
    }
    progress.value = withRepeat(
      withTiming(1, {
        duration: 1600,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
    return () => cancelAnimation(progress);
  }, [focused, progress]);

  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel={text}>
      {chars.map((ch, index) => (
        <ScannerLetter
          key={`${ch}-${index}`}
          char={ch}
          index={index}
          count={chars.length}
          progress={progress}
          fontSize={fontSize}
        />
      ))}
    </View>
  );
}

function ScannerLetter({
  char,
  index,
  count,
  progress,
  fontSize,
}: {
  char: string;
  index: number;
  count: number;
  progress: SharedValue<number>;
  fontSize: number;
}): React.JSX.Element {
  // Avoid textShadow* in animated styles — Android warns they must be nested
  // and Reanimated flattens them as props. Color + opacity + scale is enough.
  const style = useAnimatedStyle(() => {
    const pos = progress.value * Math.max(count - 1, 1);
    const dist = Math.abs(pos - index);
    const heat = Math.max(0, 1 - dist / 2.2);
    const color = interpolateColor(
      heat,
      [0, 0.45, 1],
      [DIM, SCAN_HOT, SCAN_RED],
    );
    return {
      color,
      opacity: 0.35 + heat * 0.65,
      transform: [{ scale: 1 + heat * 0.06 }],
    };
  });

  if (char === ' ') {
    return <View style={{ width: fontSize * 0.38 }} />;
  }

  return (
    <Animated.Text
      style={[
        {
          fontSize,
          fontWeight: '800',
          letterSpacing: 0.8,
        },
        style,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
