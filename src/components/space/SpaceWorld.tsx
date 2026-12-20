import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { PlanetArt } from './PlanetArt';
import { RocketArt } from './RocketArt';
import { BODIES, type BodyId } from '@/lib/space';
import { playEffect } from '@/lib/sfx';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;

/** Where each body sits, 0–1 across and down: a winding flight path out from the Sun */
const TALL: Record<BodyId, [number, number]> = {
  sun: [0.16, 0.07],
  mercury: [0.5, 0.09],
  venus: [0.8, 0.19],
  earth: [0.52, 0.3],
  moon: [0.24, 0.28],
  mars: [0.22, 0.45],
  jupiter: [0.66, 0.5],
  saturn: [0.3, 0.67],
  uranus: [0.74, 0.78],
  neptune: [0.36, 0.91],
};
const WIDE: Record<BodyId, [number, number]> = {
  sun: [0.06, 0.5],
  mercury: [0.17, 0.26],
  venus: [0.25, 0.7],
  earth: [0.37, 0.34],
  moon: [0.45, 0.14],
  mars: [0.48, 0.72],
  jupiter: [0.61, 0.36],
  saturn: [0.74, 0.72],
  uranus: [0.85, 0.3],
  neptune: [0.94, 0.7],
};

interface Props {
  width: number;
  height: number;
  /** Where the rocket is parked */
  at: BodyId;
  stamps: BodyId[];
  /** Fly here and land (the screen decides what Kaiten says) */
  onLanded: (b: BodyId) => void;
  /** Tapped where the rocket already is: play there */
  onOpen: (b: BodyId) => void;
  onSun: () => void;
  /** Bumped to celebrate a new stamp on the place the rocket is */
  cheerKey: number;
  /** Something else is happening (a trip home, a game opening): no flying */
  active: boolean;
}

/**
 * The solar system, to fly around in: the Sun, the eight planets in order
 * (and our Moon next to Earth), on a dotted flight path. Tap a place: the
 * rocket flies there and Kaiten hops out. Places with a passport stamp wear
 * a gold star. Planets are drawn bigger and smaller in the right order, but
 * not to scale (Jupiter would fill the screen).
 */
export function SpaceWorld({ width: W, height: H, at, stamps, onLanded, onOpen, onSun, cheerKey, active }: Props) {
  const spots = W > H * 1.1 ? WIDE : TALL;
  const u = Math.min(W, H * 0.62, 760);
  const sizeOf = (b: BodyId) => u * (b === 'sun' ? 0.3 : 0.2 * BODIES.find((x) => x.id === b)!.size);
  const pos = (b: BodyId) => ({ x: spots[b][0] * W, y: spots[b][1] * H });

  const rocketH = u * 0.17;
  const parkAt = (b: BodyId) => {
    const p = pos(b);
    // On top of the planet, a little to the right
    return { x: p.x + sizeOf(b) * 0.18, y: p.y - sizeOf(b) * 0.42 - rocketH * 0.92 };
  };

  const rocket = useRef(new Animated.ValueXY(parkAt(at))).current;
  const turn = useRef(new Animated.Value(0)).current;
  const kaiten = useRef(new Animated.Value(1)).current;
  const twinkle = useRef(new Animated.Value(0)).current;
  const cheer = useRef(new Animated.Value(0)).current;
  const [flying, setFlying] = useState(false);
  const [here, setHere] = useState<BodyId>(at);

  // A new layout (rotation): put the rocket back on its planet
  useEffect(() => {
    if (!flying) rocket.setValue(parkAt(here));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [twinkle]);

  useEffect(() => {
    if (!cheerKey) return;
    cheer.setValue(0);
    Animated.timing(cheer, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [cheerKey, cheer]);

  const fly = (b: BodyId) => {
    const from = parkAt(here);
    const to = parkAt(b);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;
    setFlying(true);
    void playEffect('whee', 0.6);
    Animated.sequence([
      Animated.timing(kaiten, { toValue: 0, duration: 180, useNativeDriver: true }),
      Animated.timing(turn, { toValue: angle, duration: 260, useNativeDriver: true }),
      Animated.timing(rocket, { toValue: to, duration: Math.min(2200, 700 + dist * 2.2), easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(turn, { toValue: 0, duration: 260, useNativeDriver: true }),
      Animated.spring(kaiten, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start(() => {
      setFlying(false);
      setHere(b);
      void playEffect('bonk', 0.4);
      onLanded(b);
    });
  };

  const press = (b: BodyId) => {
    if (!active || flying) return;
    if (b === 'sun') {
      onSun();
      return;
    }
    if (b === here) onOpen(b);
    else fly(b);
  };

  // The dotted flight path, through the planets in order
  const path = useMemo(() => {
    const pts = BODIES.filter((b) => b.id !== 'moon').map((b) => pos(b.id));
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const c = pts[i];
      d += ` Q ${(a.x + c.x) / 2 + (c.y - a.y) * 0.2} ${(a.y + c.y) / 2 - (c.x - a.x) * 0.2} ${c.x} ${c.y}`;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  const stars = useMemo(
    () => Array.from({ length: 60 }, (_, i) => ({ x: ((i * 73) % 997) / 997, y: ((i * 131) % 991) / 991, r: 0.8 + (i % 4) * 0.5, tw: i % 3 === 0 })),
    []
  );
  const kaitenH = rocketH * 0.95;
  const herePos = parkAt(here);

  return (
    <View style={{ width: W, height: H }}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="spaceSky" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#0B1026" />
            <Stop offset="0.6" stopColor="#1E1B4B" />
            <Stop offset="1" stopColor="#2E1065" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#spaceSky)" />
        <Path d={path} stroke="#A5B4FC" strokeWidth={2.5} strokeDasharray="2 10" strokeLinecap="round" fill="none" opacity={0.55} />
      </Svg>
      {stars.map((st, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: st.x * W,
            top: st.y * H,
            width: st.r * 2,
            height: st.r * 2,
            borderRadius: st.r,
            backgroundColor: '#FFFFFF',
            opacity: st.tw ? twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) : 0.7,
          }}
        />
      ))}

      {BODIES.map((b) => {
        const p = pos(b.id);
        const size = sizeOf(b.id);
        const stamped = stamps.includes(b.id);
        return (
          <Pressable
            key={b.id}
            onPress={() => press(b.id)}
            accessibilityRole="button"
            accessibilityLabel={b.name}
            hitSlop={12}
            style={{ position: 'absolute', left: p.x - size / 2, top: p.y - size / 2, width: size, alignItems: 'center' }}
          >
            <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
              <PlanetArt body={b.id} size={size} />
              {stamped && (
                <View style={[styles.stamp, { width: u * 0.075, height: u * 0.075, borderRadius: u * 0.04, right: -u * 0.01, top: -u * 0.005 }]}>
                  <Text style={{ fontSize: u * 0.042 }}>⭐</Text>
                </View>
              )}
            </View>
            <View style={[styles.label, stamped && styles.labelStamped]}>
              <Text style={[styles.labelText, { fontSize: Math.max(11, u * 0.034) }]}>
                {b.name}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {/* A burst of stars over the place that just got its stamp */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: herePos.x - u * 0.15,
          top: herePos.y,
          width: u * 0.3,
          alignItems: 'center',
          opacity: cheer.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: cheer.interpolate({ inputRange: [0, 1], outputRange: [0, -u * 0.22] }) }, { scale: cheer.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.4] }) }],
        }}
      >
        <Text style={{ fontSize: u * 0.09 }}>⭐</Text>
      </Animated.View>

      {/* The rocket, and Kaiten beside it when it's parked */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: [...rocket.getTranslateTransform(), { rotate: turn.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }],
        }}
      >
        <RocketArt size={rocketH} flame={flying} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: herePos.x - kaitenH * ASPECT - 2,
          top: herePos.y + rocketH - kaitenH,
          opacity: kaiten,
          transform: [{ scale: kaiten.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      >
        <Image source={CUTOUT} style={{ width: kaitenH * ASPECT, height: kaitenH }} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginTop: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(15,23,42,0.75)',
  },
  labelStamped: { backgroundColor: 'rgba(180,83,9,0.95)' },
  stamp: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B45309',
    borderWidth: 2,
    borderColor: '#FDE68A',
  },
  labelText: { color: '#FFFFFF', fontWeight: '900' },
});
