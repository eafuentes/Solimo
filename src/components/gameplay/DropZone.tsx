import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, Animated } from 'react-native';
import { fireArmed, registerZone, registerZoneCelebration, updateZoneLayout } from './dropRegistry';
import type { DropResult } from './DraggableItem';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';

export interface DropZoneLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DropZoneProps {
  label: string;
  emoji: string;
  highlight?: boolean;
  onLayout?: (layout: DropZoneLayout) => void;
  zoneId: string;
  /** Tap-to-answer: return the result so the tapped item flies in too */
  onPress?: () => DropResult;
  /** What the child has collected here this quest: the zone fills up as they play */
  collected?: string[];
  /**
   * Stretch to fill the parent (a row of zones on a board). Off for a zone
   * standing on its own in the page's column: on iOS a flexing zone there
   * grows to the whole scroll height.
   */
  fill?: boolean;
}

export function DropZone({ label, emoji, highlight, onLayout, zoneId, onPress, collected, fill = true }: DropZoneProps) {
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  const { s, width, height } = useLayout();
  const [hover, setHover] = useState(false);
  const grow = useRef(new Animated.Value(1)).current;
  // Latest onLayout without re-registering the zone on every render
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;

  const measureZone = useCallback(() => {
    viewRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        updateZoneLayout(zoneId, { x, y, width, height });
        onLayoutRef.current?.({ x, y, width, height });
      }
    });
  }, [zoneId]);

  useEffect(() => registerZone(zoneId, { measure: measureZone, setHover }), [zoneId, measureZone]);

  // Gulp + sparkle when it receives a correct answer
  const gulp = useRef(new Animated.Value(1)).current;
  const sparkle = useRef(new Animated.Value(0)).current;
  useEffect(
    () =>
      registerZoneCelebration(zoneId, () => {
        gulp.setValue(1);
        sparkle.setValue(0);
        Animated.parallel([
          Animated.sequence([
            Animated.timing(gulp, { toValue: 1.18, duration: 120, useNativeDriver: true }),
            Animated.spring(gulp, { toValue: 1, friction: 3, tension: 120, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(sparkle, { toValue: 1, duration: 450, useNativeDriver: true }),
            Animated.timing(sparkle, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ]).start();
      }),
    [zoneId, gulp, sparkle]
  );

  const handlePress = () => {
    const result = onPress?.();
    if (result === 'correct' || result === 'wrong') fireArmed(zoneId, result);
  };

  // "Bring it here!" — the zone opens up while an item hovers over it
  useEffect(() => {
    Animated.spring(grow, { toValue: hover ? 1.08 : 1, friction: 5, useNativeDriver: true }).start();
  }, [hover, grow]);

  // Rotation / fold / Split View can move the zone without resizing it, which
  // would not fire onLayout. Re-measure once the new layout has settled.
  useEffect(() => {
    const t = setTimeout(measureZone, 250);
    return () => clearTimeout(t);
  }, [width, height, measureZone]);

  return (
    <Pressable onPress={handlePress} style={fill ? styles.pressable : styles.pressableFixed} onPressIn={measureZone}>
      <Animated.View
        ref={viewRef}
        onLayout={measureZone}
        nativeID={zoneId}
        style={[
          styles.zone,
          !fill && styles.zoneFixed,
          { minHeight: s(110), transform: [{ scale: Animated.multiply(grow, gulp) }] },
          (highlight || hover) && styles.zoneHighlight,
          (highlight || hover) && styles.zonePulse,
          hover && styles.zoneHover,
        ]}
      >
        <Text style={[styles.emoji, { fontSize: s(54), lineHeight: s(64) }]}>{emoji}</Text>
        {/* Sparkles burst out of the zone on a correct answer */}
        {(['-1,-1', '1,-1', '-1,1', '1,1'] as const).map((d) => {
          const [dx, dy] = d.split(',').map(Number);
          return (
            <Animated.Text
              key={d}
              pointerEvents="none"
              style={[
                styles.sparkle,
                {
                  fontSize: s(22),
                  opacity: sparkle.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateX: sparkle.interpolate({ inputRange: [0, 1], outputRange: [0, dx * s(70)] }) },
                    { translateY: sparkle.interpolate({ inputRange: [0, 1], outputRange: [0, dy * s(50)] }) },
                  ],
                },
              ]}
            >
              ✨
            </Animated.Text>
          );
        })}
        <Text style={[styles.label, { fontSize: s(13) }]}>{label}</Text>
        {collected && collected.length > 0 ? (
          <View style={[styles.collected, { marginTop: s(4) }]}>
            {collected.slice(-8).map((c, i) => (
              <CollectedItem key={`${i}-${c}`} emoji={c} size={s(18)} />
            ))}
          </View>
        ) : null}
        {highlight || hover ? (
          <Text style={[styles.dropHint, { fontSize: s(10) }]}>{hover ? 'LET GO!' : 'DROP HERE'}</Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/** A collected treasure pops in when it arrives */
function CollectedItem({ emoji, size }: { emoji: string; size: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <Animated.Text style={{ fontSize: size, transform: [{ scale: pop }] }}>{emoji}</Animated.Text>
  );
}

const styles = StyleSheet.create({
  collected: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 2,
    maxWidth: 200,
  },
  pressable: {
    flex: 1,
  },
  pressableFixed: {
    flexGrow: 0,
    flexShrink: 0,
  },
  zoneFixed: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    minWidth: 150,
  },
  // A friendly "place" (a big basket, camp, bag) rather than a dashed form box
  zone: {
    flex: 1,
    minHeight: 110,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  zoneHighlight: {
    borderColor: '#FCD34D',
    backgroundColor: 'rgba(252, 211, 77, 0.2)',
    borderStyle: 'solid',
  },
  sparkle: {
    position: 'absolute',
    alignSelf: 'center',
    top: '35%',
  },
  zoneHover: {
    backgroundColor: 'rgba(252, 211, 77, 0.38)',
    borderColor: '#F59E0B',
  },
  zonePulse: {
    shadowColor: '#FCD34D',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  emoji: {
    fontSize: 36,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
    textAlign: 'center',
  },
  dropHint: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '900',
    color: '#B45309',
    letterSpacing: 1,
  },
});
