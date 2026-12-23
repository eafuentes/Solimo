import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '@/components/Text';
import { playEffect } from '@/lib/sfx';
import { holdForArrival, openArrival } from '@/lib/arrival';
import { Art } from '@/components/art/StickerArt';

const CONFETTI = ['🎉', '✨', '⭐', '🎊', '💫', '🌟'];
const PIECES = 14;
const HOLD_MS = 260;
const OPEN_MS = 620;

/**
 * Landing on an island. The map's dive ends in the island's color, so the
 * game screen starts in that same color with the island's emoji in the middle.
 * The emoji pops, confetti bursts out, and the color pulls back in a circle to
 * show the game. Touches pass through, so a quick child can start right away.
 */
export function IslandArrival({ color, emoji, onDone }: { color: string; emoji: string; onDone?: () => void }) {
  const { width, height } = useWindowDimensions();
  const open = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const [done, setDone] = useState(false);

  // A circle big enough to cover the screen from its middle
  const cover = Math.hypot(width, height) * 1.05;
  const emojiSize = Math.min(width, height) * 0.26;

  // Each piece of confetti has its own direction, distance and spin
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2 + Math.random() * 0.4;
        const dist = Math.min(width, height) * (0.28 + Math.random() * 0.22);
        return {
          emoji: CONFETTI[i % CONFETTI.length],
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist,
          spin: `${(Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 240)}deg`,
          size: emojiSize * (0.22 + Math.random() * 0.14),
        };
      }),
    // Only once, when the island is reached
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    // The game's first question waits until the color has pulled back
    holdForArrival();
    void playEffect('chime', 0.6);
    const anim = Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }),
      Animated.delay(HOLD_MS),
      Animated.parallel([
        Animated.timing(open, {
          toValue: 1,
          duration: OPEN_MS,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(burst, {
          toValue: 1,
          duration: OPEN_MS + 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    anim.start(() => {
      setDone(true);
      openArrival();
      onDone?.();
    });
    return () => {
      anim.stop();
      openArrival();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pop, burst]);

  if (done) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.layer]}>
      {/* The island's color, closing like a camera iris */}
      <Animated.View
        style={{
          position: 'absolute',
          width: cover,
          height: cover,
          borderRadius: cover / 2,
          left: width / 2 - cover / 2,
          top: height / 2 - cover / 2,
          backgroundColor: color,
          transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }],
        }}
      />
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        {pieces.map((p, i) => (
          <Animated.Text
            key={i}
            style={{
              position: 'absolute',
              fontSize: p.size,
              opacity: burst.interpolate({ inputRange: [0, 0.05, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                // Out, then falling a little, like real confetti
                {
                  translateY: burst.interpolate({
                    inputRange: [0, 0.6, 1],
                    outputRange: [0, p.dy * 0.9, p.dy + emojiSize * 0.5],
                  }),
                },
                { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.spin] }) },
              ],
            }}
          >
            {p.emoji}
          </Animated.Text>
        ))}
        <Animated.View
          style={{
            opacity: open.interpolate({ inputRange: [0, 0.5, 0.8], outputRange: [1, 1, 0] }),
            transform: [
              { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
              { scale: open.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) },
            ],
          }}
        >
          <Art emoji={emoji} size={emojiSize * 1.2} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { zIndex: 50, elevation: 50 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
