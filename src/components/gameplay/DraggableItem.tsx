import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text } from '@/components/Text';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { DropZoneLayout } from './DropZone';
import { useLayout } from '@/lib/layout';

export interface DraggableItemModel {
  id: string;
  label: string;
  emoji?: string;
  color?: string;
  payload?: unknown;
}

interface DraggableItemProps {
  item: DraggableItemModel;
  disabled?: boolean;
  dropZones: Record<string, DropZoneLayout | undefined>;
  onDrop: (itemId: string, zoneId: string | null) => void;
  onTapSend?: (itemId: string) => void;
  size?: number;
}

function pointInZone(x: number, y: number, zone: DropZoneLayout): boolean {
  return x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height;
}

function findDropZone(
  absX: number,
  absY: number,
  dropZones: Record<string, DropZoneLayout | undefined>
): string | null {
  if (!Number.isFinite(absX) || !Number.isFinite(absY)) {
    return null;
  }

  for (const [zoneId, layout] of Object.entries(dropZones)) {
    if (layout && pointInZone(absX, absY, layout)) {
      return zoneId;
    }
  }

  // For web / imprecise coords: snap to nearest zone center within range
  let nearestId: string | null = null;
  let nearestDistance = 96;
  for (const [zoneId, layout] of Object.entries(dropZones)) {
    if (!layout) continue;
    const centerX = layout.x + layout.width / 2;
    const centerY = layout.y + layout.height / 2;
    const distance = Math.hypot(absX - centerX, absY - centerY);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestId = zoneId;
    }
  }
  return nearestId;
}

export function DraggableItem({
  item,
  disabled,
  dropZones,
  onDrop,
  onTapSend,
  size: baseSize = 72,
}: DraggableItemProps) {
  // Bigger touch targets on iPad / unfolded foldables
  const { scale } = useLayout();
  const size = Math.round(baseSize * scale);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const isDragging = useSharedValue(0);

  const finishDrop = (absX: number, absY: number) => {
    const matched = findDropZone(absX, absY, dropZones);
    onDrop(item.id, matched);
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onBegin(() => {
      isDragging.value = withSpring(1);
    })
    .onStart(() => {
      startX.value = translateX.value;
      startY.value = translateY.value;
    })
    .onUpdate((e) => {
      translateX.value = startX.value + e.translationX;
      translateY.value = startY.value + e.translationY;
    })
    .onEnd((e) => {
      isDragging.value = withSpring(0);
      runOnJS(finishDrop)(e.absoluteX, e.absoluteY);
      translateX.value = withSpring(0, { damping: 14, stiffness: 180 });
      translateY.value = withSpring(0, { damping: 14, stiffness: 180 });
    })
    .onFinalize(() => {
      isDragging.value = withSpring(0);
    });

  const animatedStyle = useAnimatedStyle(() => {
    const lift = isDragging.value;
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: 1 + lift * 0.14 },
        { rotate: `${lift * -3}deg` },
      ],
      zIndex: lift > 0.05 ? 20 : 1,
      shadowOpacity: 0.12 + lift * 0.28,
      elevation: 3 + lift * 8,
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, animatedStyle]}>
        <Pressable
          onPress={() => onTapSend?.(item.id)}
          disabled={disabled || !onTapSend}
          style={[
            styles.item,
            {
              width: size,
              height: size,
              backgroundColor: item.color ?? '#FFFFFF',
            },
          ]}
        >
          <View style={styles.shine} />
          {item.emoji ? (
            <Text style={[styles.emoji, { fontSize: Math.round(size * 0.36) }]}>{item.emoji}</Text>
          ) : null}
          <Text
            style={[
              styles.label,
              item.emoji
                ? { fontSize: Math.max(10, Math.round(size * 0.13)) }
                : styles.labelOnly,
              !item.emoji && { fontSize: Math.round(size * 0.46) },
              isDark(item.color) && { color: '#FFFFFF' },
            ]}
            numberOfLines={1}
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
  wrap: {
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
