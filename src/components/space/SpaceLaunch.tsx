import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { RocketArt } from './RocketArt';
import { PlanetArt } from './PlanetArt';
import { playEffect } from '@/lib/sfx';
import { say } from '@/lib/speech';

/** The whole trip, start to finish */
export const LAUNCH_MS = 3400;

/**
 * Blasting off to space, or flying home: the rocket shakes and roars in the
 * middle, clouds rush past, the blue sky turns into night full of stars, and
 * Earth drops away below (or comes up to meet us on the way home). Then
 * onDone, and the screen changes underneath.
 */
export function SpaceLaunch({ to, onDone }: { to: 'space' | 'home'; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const trip = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const flicker = useRef(new Animated.Value(0)).current;
  const up = to === 'space';

  useEffect(() => {
    void playEffect('whee', 0.7);
    void say(up ? 'Here we go! Up, up to space!' : 'Back home to Earth!', 'praise');
    const shakeLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 50, useNativeDriver: true }),
      ])
    );
    const flameLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 1, duration: 90, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0, duration: 90, useNativeDriver: true }),
      ])
    );
    shakeLoop.start();
    flameLoop.start();
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    Animated.timing(trip, { toValue: 1, duration: LAUNCH_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    const end = setTimeout(onDone, LAUNCH_MS);
    return () => {
      shakeLoop.stop();
      flameLoop.stop();
      clearTimeout(end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 0 = on the ground (blue sky), 1 = in space (night)
  const height = trip.interpolate({ inputRange: [0, 1], outputRange: up ? [0, 1] : [1, 0] });
  const u = Math.min(W, H);
  const rocket = u * 0.34;
  const earth = u * 1.1;
  const clouds = [
    { x: 0.12, y: 0.2, s: 0.3 },
    { x: 0.7, y: 0.35, s: 0.36 },
    { x: 0.3, y: 0.6, s: 0.26 },
    { x: 0.78, y: 0.78, s: 0.3 },
  ];
  const stars = Array.from({ length: 28 }, (_, i) => ({ x: (i * 37) % 100, y: (i * 53) % 100, r: 1.5 + (i % 3) }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wrap, { opacity: fade }]} pointerEvents="auto">
      {/* Night, under a blue sky that fades away as we climb */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0B1026' }]} />
      {stars.map((st, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: (st.x / 100) * W,
            top: (st.y / 100) * H,
            width: st.r * 2,
            height: st.r * 2,
            borderRadius: st.r,
            backgroundColor: '#FFFFFF',
            opacity: height.interpolate({ inputRange: [0.4, 0.9], outputRange: [0, 1], extrapolate: 'clamp' }),
          }}
        />
      ))}
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: '#7CC4F5', opacity: height.interpolate({ inputRange: [0, 0.65], outputRange: [1, 0], extrapolate: 'clamp' }) }]}
      />
      {/* Clouds rush down past the rocket */}
      {clouds.map((c, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: c.x * W - (c.s * u) / 2,
            top: c.y * H,
            width: c.s * u,
            height: c.s * u * 0.4,
            borderRadius: c.s * u,
            backgroundColor: '#FFFFFF',
            opacity: height.interpolate({ inputRange: [0, 0.5], outputRange: [0.95, 0], extrapolate: 'clamp' }),
            transform: [{ translateY: height.interpolate({ inputRange: [0, 1], outputRange: [0, H * 1.4] }) }],
          }}
        />
      ))}
      {/* Earth drops away below */}
      <Animated.View
        style={{
          position: 'absolute',
          left: W / 2 - earth / 2,
          top: H - earth * 0.32,
          transform: [
            { translateY: height.interpolate({ inputRange: [0, 1], outputRange: [earth * 0.25, -H * 0.18] }) },
            { scale: height.interpolate({ inputRange: [0, 1], outputRange: [1.6, 0.3] }) },
          ],
          opacity: height.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
        }}
      >
        <PlanetArt body="earth" size={earth} />
      </Animated.View>
      {/* The rocket, roaring in the middle */}
      <Animated.View
        style={{
          position: 'absolute',
          left: W / 2 - (rocket * 0.6) / 2,
          top: H * 0.3,
          transform: [
            { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-2, 2] }) },
            { rotate: up ? '0deg' : '180deg' },
          ],
        }}
      >
        <RocketArt size={rocket} />
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity: flicker }}>
          <RocketArt size={rocket} flame />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 100, elevation: 100, overflow: 'hidden' },
});
