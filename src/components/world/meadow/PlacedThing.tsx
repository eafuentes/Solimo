import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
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
import { KNOCKS_TO_BUILD, motionOf, SCALES, type Placed } from '@/lib/camp';
import { CityArt, hasCityArt } from './CityArt';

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
  /** Tapped to resize: it holds still and shows a ring (the ➕ / ➖ are drawn by the meadow) */
  selected: boolean;
  /** Pinched with two fingers: the new size (1 = normal) */
  onResize: (uid: string, scale: number) => void;
}

const MIN_SCALE = SCALES[0];
const MAX_SCALE = SCALES[SCALES.length - 1];

function PlacedThingImpl({ item, x, y, size, fresh, onMove, onTap, onDragAt, onDragState, onDropAt, selected, onResize }: Props) {
  // Two-finger pinch: it grows and shrinks live, and the size is kept when the fingers lift
  const pinch = useSharedValue(1);
  const baseScale = item.scale ?? 1;
  useEffect(() => {
    // The meadow has redrawn it at the new size: drop the live pinch
    pinch.value = 1;
  }, [size, pinch]);
  /** A city building still going up: how far (0..1); null when finished */
  const rising = item.knocks !== undefined && item.knocks < KNOCKS_TO_BUILD ? item.knocks / KNOCKS_TO_BUILD : null;
  // Held still while selected or being built, so the buttons and the hammer stay with it
  const hold = useSharedValue(0);
  useEffect(() => {
    hold.value = withTiming(selected || rising !== null ? 1 : 0, { duration: 250 });
  }, [selected, rising, hold]);
  const nudge = useSharedValue(0);
  const bx = useSharedValue(x);
  const by = useSharedValue(y);
  const tx = useSharedValue(0);
  const ty = useSharedValue(fresh ? -400 : 0);
  const lift = useSharedValue(0);
  const hop = useSharedValue(0);
  // A gentle idle sway, each thing at its own pace
  const sway = useSharedValue(0);
  const seed = useRef((item.uid.charCodeAt(item.uid.length - 1) % 7) / 7).current;
  // Animals walk about, birds and butterflies flutter, frogs and dolphins jump
  const motion = motionOf(item);
  const phase = useSharedValue(seed * 2);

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
    const period = { still: 4000, walk: 7000, slow: 14000, fly: 5000, jump: 3200, bob: 3000, hover: 3600 }[motion] * (0.85 + seed * 0.3);
    phase.value = seed * 2;
    phase.value = withRepeat(withTiming(seed * 2 + 2, { duration: period, easing: Easing.linear }), -1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const haptic = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  // Raised above everything while held. Set from React, not every animation
  // frame: an animated zIndex makes iOS re-lay out the meadow each frame.
  const [held, setHeld] = useState(false);
  const startDrag = () => {
    setHeld(true);
    onDragState(true);
    haptic();
  };
  const endPinch = () => {
    setHeld(false);
    onDragState(false);
  };
  const finish = (absX: number, absY: number, nx: number, ny: number) => {
    setHeld(false);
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
      runOnJS(startDrag)();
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

  const pinchGesture = Gesture.Pinch()
    .hitSlop(size * 0.4)
    .onStart(() => {
      runOnJS(startDrag)();
    })
    .onUpdate((e) => {
      const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, baseScale * e.scale));
      pinch.value = target / baseScale;
    })
    .onEnd(() => {
      const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, baseScale * pinch.value));
      runOnJS(onResize)(item.uid, Math.round(target * 100) / 100);
    })
    .onFinalize(() => {
      runOnJS(endPinch)();
    });

  const tap = Gesture.Tap()
    .maxDuration(400)
    .onEnd(() => {
      if (rising !== null) {
        // Being built: a hammer knock squashes it instead of a hop
        nudge.value = withSequence(withTiming(-1, { duration: 70 }), withSpring(0, { damping: 5, stiffness: 260 }));
      } else {
        hop.value = withSequence(withTiming(1, { duration: 150 }), withSpring(0, { damping: 6, stiffness: 180 }));
      }
      runOnJS(onTap)(item.uid);
    });

  /** Where the motion puts it right now: [dx, dy (up is negative), facing, spin] */
  const wander = (): [number, number, number, number] => {
    'worklet';
    const p = phase.value;
    const free = (1 - lift.value) * (1 - hold.value);
    const pi = Math.PI;
    switch (motion) {
      case 'walk':
      case 'slow': {
        const dx = -Math.cos(pi * p) * size * (motion === 'slow' ? 0.5 : 0.9);
        // Little steps as it goes
        const step = motion === 'walk' ? -Math.abs(Math.sin(pi * p * 8)) * size * 0.08 : 0;
        // Emoji animals face left: flip while moving right
        return [dx * free, step * free, Math.sin(pi * p) > 0 ? -1 : 1, 0];
      }
      case 'fly':
        return [Math.sin(pi * p) * size * 0.7 * free, (-size * 0.45 + Math.sin(2 * pi * p) * size * 0.25) * free, Math.cos(pi * p) > 0 ? -1 : 1, 0];
      case 'jump': {
        const t = p % 1;
        const up = t > 0.72 ? Math.sin((pi * (t - 0.72)) / 0.28) : 0;
        return [0, -up * size * 0.9 * free, 1, up * 360 * free];
      }
      case 'bob':
        return [0, Math.sin(2 * pi * p) * size * 0.07 * free, 1, 0];
      case 'hover':
        return [0, (-size * 0.25 + Math.sin(2 * pi * p) * size * 0.15) * free, 1, 0];
      default:
        return [0, 0, 1, 0];
    }
  };

  const style = useAnimatedStyle(() => {
    const [dx, dy, face, spin] = wander();
    return {
      transform: [
        { translateX: bx.value + tx.value + dx - size / 2 },
        { translateY: by.value + ty.value + dy - size - lift.value * 14 - hop.value * size * 0.45 },
        // Grows from its feet, so it stays standing where it is while pinched
        { translateY: (size * (1 - pinch.value)) / 2 },
        { scale: (1 + lift.value * 0.18 + nudge.value * 0.08) * pinch.value },
        { rotate: `${(sway.value - 0.5) * 6 + spin}deg` },
        { scaleX: face },
      ],
    };
  });
  const shadow = useAnimatedStyle(() => {
    const [dx, dy] = wander();
    // The shadow stays on the ground and shrinks when the thing is up in the air
    const air = Math.min(1, -dy / size);
    return {
      opacity: 0.25 - lift.value * 0.12 - air * 0.12,
      transform: [
        { translateX: bx.value + tx.value + dx - size * 0.35 },
        { translateY: by.value + ty.value - size * 0.08 },
        { scale: 1 - lift.value * 0.25 - air * 0.4 },
      ],
    };
  });

  /** Our own drawing for town pieces; the emoji for stickers and prizes */
  const art = item.kind === 'city' && hasCityArt(item.ref);
  const face = (k: number) =>
    art ? <CityArt id={item.ref} size={size * k} /> : <Text style={{ fontSize: size * 0.8 * k, textAlign: 'center' }}>{item.emoji}</Text>;

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.shadow, { width: size * 0.7, height: size * 0.16, borderRadius: size }, shadow]} />
      <GestureDetector gesture={Gesture.Simultaneous(pinchGesture, Gesture.Exclusive(pan, tap))}>
        <Animated.View
          style={[styles.thing, { width: size, height: size, zIndex: held ? 60 : 3 }, style]}
          accessibilityRole="button"
          accessibilityLabel={`${item.emoji}. Drag to move, or onto the backpack to put away`}
        >
          {selected && <View pointerEvents="none" style={[styles.ring, { width: size * 1.15, height: size * 1.15, borderRadius: size, left: -size * 0.075, top: -size * 0.05 }]} />}
          {rising === null ? (
            face(1)
          ) : (
            <>
              {/* The blueprint: the whole building, faint */}
              <View style={[styles.ghost, { width: size, height: size }]}>{face(1)}</View>
              {/* What's built so far: it rises from the ground a knock at a time */}
              <View pointerEvents="none" style={[styles.clip, { width: size, height: size * (0.08 + 0.92 * rising) }]}>
                {face(1)}
              </View>
              <Text style={[styles.abs, { fontSize: size * 0.22, left: -size * 0.08, bottom: -size * 0.04 }]}>🚧</Text>
              <HammerHint size={size} />
            </>
          )}
        </Animated.View>
      </GestureDetector>
    </>
  );
}

/** A big hammer bouncing over a building that's waiting to be tapped up */
function HammerHint({ size }: { size: number }) {
  const b = useSharedValue(0);
  useEffect(() => {
    b.value = withRepeat(withTiming(1, { duration: 450, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [b]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${-30 + b.value * 45}deg` }, { translateY: -b.value * 4 }] }));
  const badge = Math.max(34, size * 0.42);
  return (
    <Animated.View pointerEvents="none" style={[styles.hammer, { width: badge, height: badge, borderRadius: badge / 2, right: -badge * 0.35, top: -badge * 0.35 }, st]}>
      <Text style={{ fontSize: badge * 0.6 }}>🔨</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  thing: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  abs: { position: 'absolute', textAlign: 'center' },
  ghost: { position: 'absolute', left: 0, bottom: 0, opacity: 0.25, alignItems: 'center', justifyContent: 'flex-end' },
  clip: { position: 'absolute', left: 0, bottom: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  ring: { position: 'absolute', borderWidth: 4, borderColor: '#FFFFFF', borderStyle: 'dashed', backgroundColor: 'rgba(255,232,115,0.35)' },
  hammer: { position: 'absolute', backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#F59E0B', alignItems: 'center', justifyContent: 'center' },
  shadow: { position: 'absolute', left: 0, top: 0, backgroundColor: '#0F172A' },
});

/** Memoized: the meadow re-renders often (footprints, sparkles); scenery needn't */
export const PlacedThing = React.memo(PlacedThingImpl);
