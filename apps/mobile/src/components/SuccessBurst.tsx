import React, { useEffect } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { radii } from '../theme/tokens';
import { hapticSuccess } from '../utils/haptics';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  onDone: () => void;
};

/** Brief celebration overlay after add / target save. */
export function SuccessBurst({
  visible,
  title,
  message,
  onDone,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const scale = useSharedValue(0.85);

  useEffect(() => {
    if (!visible) return;
    hapticSuccess();
    scale.value = withSequence(
      withTiming(1.06, { duration: 220, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 160 }),
    );
    const t = setTimeout(onDone, 1600);
    return () => clearTimeout(t);
  }, [visible, onDone, scale]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDone}>
      <Pressable
        onPress={onDone}
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.55)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(120)}
          style={[
            {
              backgroundColor: theme.colors.surface,
              borderRadius: radii.sheet,
              paddingVertical: 28,
              paddingHorizontal: 24,
              width: '100%',
              maxWidth: 340,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: theme.colors.border,
            },
            cardStyle,
          ]}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: theme.colors.drop,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700' }}>✓</Text>
          </View>
          <Text
            style={{
              color: theme.colors.text,
              textAlign: 'center',
              marginBottom: 8,
              ...theme.typography.title,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              color: theme.colors.textMuted,
              textAlign: 'center',
              ...theme.typography.body,
            }}
          >
            {message}
          </Text>
          <Sparkles />
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function Sparkles(): React.JSX.Element {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 10,
        marginTop: 20,
        height: 8,
        alignItems: 'center',
      }}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <Spark key={i} delay={i * 70} color={i % 2 ? theme.colors.drop : theme.colors.target} />
      ))}
    </View>
  );
}

function Spark({ delay, color }: { delay: number; color: string }): React.JSX.Element {
  const o = useSharedValue(0.25);
  useEffect(() => {
    o.value = withDelay(
      delay,
      withSequence(
        withTiming(1, { duration: 200 }),
        withTiming(0.3, { duration: 400 }),
      ),
    );
  }, [delay, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[
        {
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}
