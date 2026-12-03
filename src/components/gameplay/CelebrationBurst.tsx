import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  runOnJS,
} from 'react-native-reanimated';

interface CelebrationBurstProps {
  trigger: number;
  onDone?: () => void;
}

const PARTICLES = ['⭐', '🧭', '✨', '💎', '🌟'];

export function CelebrationBurst({ trigger, onDone }: CelebrationBurstProps) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.5);

  useEffect(() => {
    if (trigger <= 0) return;
    opacity.value = 1;
    scale.value = 0.6;
    opacity.value = withDelay(500, withTiming(0, { duration: 400 }));
    scale.value = withTiming(1.4, { duration: 500 }, (finished) => {
      if (finished && onDone) runOnJS(onDone)();
    });
  }, [trigger, opacity, scale, onDone]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  if (trigger <= 0) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.container, style]}>
      {PARTICLES.map((p, i) => (
        <Text key={`${trigger}-${i}`} style={[styles.particle, { left: i * 28 }]}>
          {p}
        </Text>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    zIndex: 20,
  },
  particle: {
    fontSize: 22,
    position: 'relative',
  },
});
