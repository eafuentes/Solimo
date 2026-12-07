import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { Placed } from '@/lib/camp';

/**
 * Something from the backpack standing on the meadow. Drag it anywhere (it
 * lifts up and grows a little while held), tap it to make it hop, or drag it
 * onto the backpack to put it away. New ones drop in from the sky.
 */
interface Props {
  item: Placed;
  x: number;
  y: number;
  size: number;
  fresh: boolean;
  onMove: (uid: string, x: number, y: number) => void;
  onTap: (uid: string) => void;
  /** Called while dragging, with the finger's screen position (to light up the backpack) */
  onDragAt: (absX: number, absY: number) => void;
  onDragState: (dragging: boolean) => void;
  /** Dropped here: true if it went into the backpack */
  onDropAt: (uid: string, absX: number, absY: number) => boolean;
}

export function PlacedThing({ item, x, y, size, fresh, onMove, onTap, onDragAt, onDragState, onDropAt }: Props) {
  const bx = useSharedValue(x);
  const by = useSharedValue(y);
  const tx = useSharedValue(0);
  const ty = useSharedValue(fresh ? -400 : 0);
  const lift = useSharedValue(0);
  const hop = useSharedValue(0);
  const gone = useSharedValue(1);
  // A gentle idle sway, each thing at its own pace
  const sway = useSharedValue(0);
  const seed = useRef((item.uid.charCodeAt(item.uid.length - 1) % 7) / 7).current;

  useEffect(() => {
    bx.value = x;
    by.value = y;
  }, [x, y, bx, by]);

  useEffect(() => {
    if (fresh) {
      ty.value = withSpring(0, { damping: 9, stiffness: 120 });
    }
    sway.value = withDelay(
      seed * 900,
      withRepeat(withTiming(1, { duration: 1400 + seed * 600, easing: Easing.inOut(Easing.sin) }), -1, true)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const haptic = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const finish = (absX: number, absY: number, nx: number, ny: number) => {
    onDragState(false);
    const stored = onDropAt(item.uid, absX, absY);
    if (!stored) onMove(item.uid, nx, ny);
  };

  const pan = Gesture.Pan()
    .minDistance(4)
    .onBegin(() => {
      lift.value = withSpring(1, { damping: 12 });
    })
    .onStart(() => {
      runOnJS(onDragState)(true);
      runOnJS(haptic)();
    })
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY;
      runOnJS(onDragAt)(e.absoluteX, e.absoluteY);
    })
    .onEnd((e) => {
      const nx = bx.value + e.translationX;
      const ny = by.value + e.translationY;
      bx.value = nx;
      by.value = ny;
      tx.value = 0;
      ty.value = 0;
      runOnJS(finish)(e.absoluteX, e.absoluteY, nx, ny);
    })
    .onFinalize(() => {
      lift.value = withSpring(0, { damping: 10 });
    });

  const tap = Gesture.Tap()
    .maxDuration(400)
    .onEnd(() => {
      hop.value = withSequence(withTiming(1, { duration: 150 }), withSpring(0, { damping: 6, stiffness: 180 }));
      runOnJS(onTap)(item.uid);
    });

  const style = useAnimatedStyle(() => ({
    opacity: gone.value,
    transform: [
      { translateX: bx.value + tx.value - size / 2 },
      { translateY: by.value + ty.value - size - lift.value * 14 - hop.value * size * 0.45 },
      { scale: 1 + lift.value * 0.18 },
      { rotate: `${(sway.value - 0.5) * 6}deg` },
    ],
    zIndex: lift.value > 0.01 ? 60 : 3,
  }));
  const shadow = useAnimatedStyle(() => ({
    opacity: 0.25 - lift.value * 0.12,
    transform: [
      { translateX: bx.value + tx.value - size * 0.35 },
      { translateY: by.value + ty.value - size * 0.08 },
      { scale: 1 - lift.value * 0.25 },
    ],
  }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.shadow, { width: size * 0.7, height: size * 0.16, borderRadius: size }, shadow]} />
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <Animated.View
          style={[styles.thing, { width: size, height: size }, style]}
          accessibilityRole="button"
          accessibilityLabel={`${item.emoji}. Drag to move, or onto the backpack to put away`}
        >
          <Text style={{ fontSize: size * 0.8, textAlign: 'center' }}>{item.emoji}</Text>
        </Animated.View>
      </GestureDetector>
    </>
  );
}

const styles = StyleSheet.create({
  thing: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  shadow: { position: 'absolute', left: 0, top: 0, backgroundColor: '#0F172A' },
});
