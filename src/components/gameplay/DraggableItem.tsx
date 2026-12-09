import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Pressable, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/Text';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withDelay,
  withSequence,
  withRepeat,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { armItem, celebrateZone, disarmItem, remeasureZones, setHoverZone, zoneAt, zoneCenter } from './dropRegistry';
import { DropZoneLayout } from './DropZone';
import { useLayout } from '@/lib/layout';
import { useGameScene } from '@/lib/gameScene';
import { useGameFit } from '@/lib/gameFit';

export interface DraggableItemModel {
  id: string;
  label: string;
  emoji?: string;
  /** A drawing shown in place of the emoji (the emoji still names it elsewhere) */
  art?: React.ReactNode;
  color?: string;
  payload?: unknown;
}

interface DraggableItemProps {
  item: DraggableItemModel;
  disabled?: boolean;
  dropZones: Record<string, DropZoneLayout | undefined>;
  /** Return the result so the item can land in the zone or float back */
  onDrop: (itemId: string, zoneId: string | null) => DropResult;
  onTapSend?: (itemId: string) => void;
  size?: number;
  /** Gentle hint: glow and bob so the child notices this one */
  hint?: boolean;
  /**
   * One-tap answering: tapping the item answers by sending it to this zone
   * (it flies there by itself). Young kids don't need to know how to drag.
   */
  tapTarget?: string;
}

/**
 * What the game decided about a drop:
 * - 'correct': the item flies into the zone and is absorbed
 * - 'wrong': it wobbles and floats back home
 * - null / undefined: not an answer (missed the zone, or the game is busy)
 */
export type DropResult = 'correct' | 'wrong' | null | undefined | void;

const HOME = { damping: 14, stiffness: 180 };

export function DraggableItem({
  item,
  disabled,
  dropZones,
  onDrop,
  onTapSend,
  size: baseSize = 72,
  hint = false,
  tapTarget,
}: DraggableItemProps) {
  // Bigger touch targets on iPad / unfolded foldables
  const { scale } = useLayout();
  const size = Math.round(baseSize * scale);
  const scene = useGameScene();
  const fit = useGameFit();
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const isDragging = useSharedValue(0);
  const absorb = useSharedValue(0); // 0 = normal, 1 = swallowed by the zone
  const wobble = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    glow.value = hint
      ? withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.25, { duration: 650 })), -1, false)
      : withTiming(0, { duration: 200 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hint]);

  // A new question (or the item becoming playable again) brings it back home
  useEffect(() => {
    if (disabled) return;
    if (absorb.value > 0) {
      // It was swallowed by the zone: reappear at home (no flying back out)
      translateX.value = 0;
      translateY.value = 0;
      absorb.value = withTiming(0, { duration: 220 });
    } else {
      translateX.value = withSpring(0, HOME);
      translateY.value = withSpring(0, HOME);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, item.id, item.label, item.emoji, item.color]);

  const lastHoverAt = useRef(0);
  const hoverAt = (absX: number, absY: number) => {
    // ~30 checks a second is plenty for a highlight
    const now = Date.now();
    if (now - lastHoverAt.current < 33) return;
    lastHoverAt.current = now;
    const entered = setHoverZone(zoneAt(absX, absY, dropZones));
    if (entered && Platform.OS !== 'web') void Haptics.selectionAsync();
  };

  const startDrag = () => {
    remeasureZones();
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  /** Move the item so the point (fromX, fromY) lands on the zone, then respond */
  const land = (zoneId: string | null, result: DropResult, fromX: number, fromY: number) => {
    const center = zoneId ? zoneCenter(zoneId) : null;
    if (result === 'correct' && center && zoneId) {
      // Glide into the middle of the zone, then pop in, and the zone gulps it
      translateX.value = withSpring(translateX.value + (center.x - fromX) / fit, { damping: 16, stiffness: 160 });
      translateY.value = withSpring(translateY.value + (center.y - fromY) / fit, { damping: 16, stiffness: 160 });
      absorb.value = withDelay(180, withTiming(1, { duration: 320, easing: Easing.in(Easing.back(2)) }));
      setTimeout(() => celebrateZone(zoneId), 420);
      return;
    }
    if (result === 'wrong' && center && (translateX.value === 0 && translateY.value === 0)) {
      // Tapped, not dragged: hop toward the zone, wobble, and come back
      translateX.value = withSequence(
        withTiming(((center.x - fromX) / fit) * 0.35, { duration: 180 }),
        withDelay(260, withSpring(0, HOME))
      );
      translateY.value = withSequence(
        withTiming(((center.y - fromY) / fit) * 0.35, { duration: 180 }),
        withDelay(260, withSpring(0, HOME))
      );
      wobble.value = withDelay(
        180,
        withSequence(
          withTiming(-10, { duration: 70 }),
          withTiming(10, { duration: 70 }),
          withTiming(0, { duration: 70 })
        )
      );
      return;
    }
    if (result === 'wrong') {
      wobble.value = withSequence(
        withTiming(-10, { duration: 70 }),
        withTiming(10, { duration: 70 }),
        withTiming(-6, { duration: 70 }),
        withTiming(0, { duration: 70 })
      );
      translateX.value = withDelay(260, withSpring(0, HOME));
      translateY.value = withDelay(260, withSpring(0, HOME));
      return;
    }
    translateX.value = withSpring(0, HOME);
    translateY.value = withSpring(0, HOME);
  };

  const finishDrop = (absX: number, absY: number) => {
    setHoverZone(null);
    disarmItem(item.id);
    const zoneId = zoneAt(absX, absY, dropZones);
    land(zoneId, onDrop(item.id, zoneId), absX, absY);
  };

  // Tap-to-answer: remember this item; when a zone is tapped it flies there
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  const handleTap = () => {
    if (tapTarget) {
      const result = onDrop(item.id, tapTarget);
      viewRef.current?.measureInWindow((x, y, w, h) => {
        land(tapTarget, result, x + w / 2, y + h / 2);
      });
      return;
    }
    remeasureZones();
    armItem(item.id, (zoneId, result) => {
      viewRef.current?.measureInWindow((x, y, w, h) => {
        land(zoneId, result, x + w / 2, y + h / 2);
      });
    });
    onTapSend?.(item.id);
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onBegin(() => {
      isDragging.value = withSpring(1);
    })
    .onStart(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
      runOnJS(startDrag)();
    })
    .onUpdate((e) => {
      translateX.value = startX.value + e.translationX / fit;
      translateY.value = startY.value + e.translationY / fit;
      runOnJS(hoverAt)(e.absoluteX, e.absoluteY);
    })
    .onEnd((e) => {
      isDragging.value = withSpring(0);
      runOnJS(finishDrop)(e.absoluteX, e.absoluteY);
    })
    .onFinalize(() => {
      isDragging.value = withSpring(0);
    });

  const animatedStyle = useAnimatedStyle(() => {
    const lift = isDragging.value;
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value - glow.value * 6 },
        { scale: (1 + lift * 0.14 + glow.value * 0.07) * (1 - absorb.value * 0.85) },
        { rotate: `${lift * -3 + wobble.value}deg` },
      ],
      opacity: 1 - absorb.value,
      zIndex: lift > 0.05 ? 20 : 1,
      // Hint: bob, pulse and a golden glow
      shadowColor: glow.value > 0.01 ? '#F59E0B' : '#000',
      shadowRadius: 8 + glow.value * 10,
      shadowOpacity: Math.max(0.12 + lift * 0.28, glow.value * 0.9),
      elevation: 3 + lift * 8,
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, animatedStyle]}>
        <Pressable
          ref={viewRef}
          onPress={handleTap}
          disabled={disabled || (!onTapSend && !tapTarget)}
          accessibilityRole="button"
          accessibilityLabel={`Answer: ${item.label || item.emoji || ''}`}
          style={[
            styles.item,
            {
              width: size,
              height: size,
              backgroundColor: item.color ?? scene?.tile.face ?? '#FFFFFF',
            },
            // On an island: chunky tiles in the island's style (wooden planks on Number Bridge)
            scene && { borderColor: scene.tile.edge, borderBottomWidth: 8 },
            hint && styles.itemHint,
          ]}
        >
          <View style={styles.shine} />
          {item.art ? (
            <View style={{ height: Math.round(size * 0.5), justifyContent: 'center', marginBottom: 2 }}>{item.art}</View>
          ) : item.emoji ? (
            <Text style={[styles.emoji, { fontSize: Math.round(size * 0.36) }]}>{item.emoji}</Text>
          ) : null}
          <Text
            style={[
              styles.label,
              item.emoji
                ? { fontSize: Math.max(10, Math.round(size * 0.13)) }
                : styles.labelOnly,
              // Words alone ("90 degrees") get smaller and may wrap; a number stays big
              !item.emoji && !item.art && {
                fontSize: Math.round(
                  size *
                    Math.min(
                      0.46,
                      2.4 / Math.max(1, item.label.length),
                      // The longest word has to fit on one line of the tile
                      1.1 / Math.max(1, ...item.label.split(/\s+/).map((w) => w.length))
                    )
                ),
                textAlign: 'center',
              },
              !item.color && scene && { color: scene.tile.text },
              isDark(item.color) && { color: '#FFFFFF' },
            ]}
            numberOfLines={item.emoji || item.art ? 1 : 2}
            adjustsFontSizeToFit
          >
            {item.label}
          </Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

/** True for dark backgrounds (e.g. a blue or black paint pot) so the label can be white */
function isDark(hex?: string): boolean {
  const m = hex && /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

const styles = StyleSheet.create({
  itemHint: {
    borderColor: '#F59E0B',
    borderWidth: 5,
  },
  wrap: {
    // Same rounding as the card, so its shadow/glow follows the card's shape
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
  },
  item: {
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#FCD34D',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: 4,
    left: 8,
    right: 8,
    height: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  emoji: {
    fontSize: 28,
  },
  /** Label is the whole item (e.g. a numeral): big and centered */
  labelOnly: {
    marginTop: 0,
    textTransform: 'none',
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    color: '#1a1a1a',
    marginTop: 2,
    textTransform: 'uppercase',
  },
});
