import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing, useWindowDimensions } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { recentTouch } from '@/lib/touch';
import { playEffect } from '@/lib/sfx';
import { useGameScene } from '@/lib/gameScene';

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

interface ProgressStarsProps {
  /** Number of stars earned (correct answers) */
  current: number;
  /** Total stars needed to complete */
  total: number;
}

/**
 * Visual progress indicator: one treasure per right answer.
 * Each treasure flies out of the spot the child tapped and lands in its slot,
 * so the child sees their answer *become* progress.
 */
export const ProgressStars: React.FC<ProgressStarsProps> = ({ current, total }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const { s } = useLayout();
  // The island's own token (planks on Number Bridge, stones on Stepping Stones…)
  const token = useGameScene()?.token ?? '🧭';
  const { width, height } = useWindowDimensions();
  const slots = useRef<Array<Measurable | null>>([]);
  const prev = useRef(current);
  // A treasure in flight: it lands in slot `slot`; until then that slot stays empty
  const [flight, setFlight] = useState<{ slot: number; dx: number; dy: number; key: number } | null>(null);
  const fly = useRef(new Animated.Value(0)).current;

  const land = () => {
    scaleAnim.setValue(1);
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.4, duration: 160, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 3, tension: 40, useNativeDriver: true }),
    ]).start();
  };

  useEffect(() => {
    const was = prev.current;
    prev.current = current;
    if (current <= was) {
      setFlight(null);
      return;
    }
    const slot = current - 1;
    const el = slots.current[slot];
    const from = recentTouch() ?? { x: width / 2, y: height * 0.55 };
    if (!el) {
      land();
      return;
    }
    el.measureInWindow((x, y, w, h) => {
      if (!w && !h) {
        land();
        return;
      }
      setFlight({ slot, dx: from.x - (x + w / 2), dy: from.y - (y + h / 2), key: Date.now() });
      fly.setValue(0);
      void playEffect('whoosh', 0.35);
      Animated.timing(fly, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(() => {
        setFlight(null);
        void playEffect('pop', 0.6);
        land();
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  return (
    <View style={styles.container}>
      <View style={styles.starsRow}>
        {Array.from({ length: total }, (_, i) => {
          const filled = i < current && flight?.slot !== i;
          return (
            <Animated.View
              key={i}
              ref={(r) => {
                slots.current[i] = r as unknown as Measurable | null;
              }}
              style={[
                styles.starContainer,
                { minWidth: s(30) },
                i === current - 1 ? { transform: [{ scale: scaleAnim }] } : undefined,
              ]}
            >
              <Text
                style={[
                  styles.star,
                  filled ? styles.starFilled : styles.starEmpty,
                  { fontSize: filled ? s(28) : s(24) },
                ]}
              >
                {filled ? token : '○'}
              </Text>
              {flight?.slot === i && (
                <Animated.Text
                  key={flight.key}
                  pointerEvents="none"
                  style={[
                    styles.flyer,
                    {
                      fontSize: s(28),
                      transform: [
                        // A curved path: sideways early, up late
                        { translateX: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [flight.dx, flight.dx * 0.15, 0] }) },
                        { translateY: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [flight.dy, flight.dy * 0.7, 0] }) },
                        { scale: fly.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 2, 1] }) },
                        { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
                      ],
                    },
                  ]}
                >
                  {token}
                </Animated.Text>
              )}
            </Animated.View>
          );
        })}
      </View>
      <Text style={[styles.label, { fontSize: s(11) }]}>
        {current} of {total}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 12,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  starContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 28,
  },
  starFilled: {
    opacity: 1,
  },
  starEmpty: {
    opacity: 0.55,
    fontSize: 24,
    color: '#64748B',
  },
  flyer: {
    position: 'absolute',
    zIndex: 50,
    textShadowColor: 'rgba(252, 211, 77, 0.9)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  label: {
    fontSize: 11,
    fontWeight: '900',
    color: '#1E3A8A',
    marginTop: 4,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});

export default ProgressStars;
