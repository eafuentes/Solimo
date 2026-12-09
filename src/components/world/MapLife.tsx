import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { playEffect } from '@/lib/sfx';

/**
 * Makes the sea alive: waves that roll, clouds that drift over, sparkles on
 * the water, a flock of birds now and then. Tapping the water makes a splash,
 * and sometimes a fish jumps out to say hi.
 *
 * Drawn under the islands, so island buttons still get their taps.
 */

/** Wave marks, as fractions of the map (same spots as the painted map's waves) */
const WAVES: Array<[number, number]> = [
  [0.08, 0.1], [0.38, 0.08], [0.68, 0.14], [0.88, 0.32], [0.05, 0.4],
  [0.3, 0.68], [0.75, 0.66], [0.9, 0.9], [0.15, 0.92], [0.5, 0.87],
];
const SPARKLES: Array<[number, number]> = [
  [0.2, 0.25], [0.55, 0.2], [0.82, 0.5], [0.25, 0.55], [0.6, 0.78], [0.42, 0.95], [0.95, 0.72],
];
/** Small and see-through, so an island under a cloud is still easy to spot */
const CLOUDS = [
  { y: 0.02, size: 0.12, duration: 46000, start: 0.15 },
  { y: 0.44, size: 0.1, duration: 61000, start: 0.6 },
  { y: 0.8, size: 0.11, duration: 53000, start: 0.85 },
];
const JUMPERS = ['🐟', '🐠', '🐡', '🐟', '🐬'];

function useLoop(durationMs: number, startAt?: number) {
  // Fixed on first render: random start keeps things out of step, and never restarts the loop
  const start = useRef(startAt ?? Math.random()).current;
  const duration = useRef(durationMs).current;
  const t = useRef(new Animated.Value(start)).current;
  useEffect(() => {
    // Run from wherever it starts to 1, then loop from 0 forever
    const first = Animated.timing(t, { toValue: 1, duration: duration * (1 - start), easing: Easing.linear, useNativeDriver: true });
    const rest = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.timing(t, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
      ])
    );
    const all = Animated.sequence([first, rest]);
    all.start();
    return () => all.stop();
  }, [t, duration, start]);
  return t;
}

function Wave({ x, y, w }: { x: number; y: number; w: number }) {
  const t = useLoop(2600 + Math.random() * 1200);
  const phase = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - w / 2,
        top: y,
        opacity: phase.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }),
        transform: [{ translateX: phase.interpolate({ inputRange: [0, 1], outputRange: [-w * 0.15, w * 0.15] }) }],
      }}
    >
      <Svg width={w} height={w * 0.3} viewBox="0 0 24 7">
        <Path d="M1 5 q5.5 -5 11 0 t11 0" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

function Sparkle({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useLoop(2200 + Math.random() * 2400);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0, 0.95, 0, 0] }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0.3, 1, 0.3, 0.3] }) }],
      }}
    >
      <View style={[styles.sparkA, { width: size, height: size * 0.22, top: size * 0.39, borderRadius: size }]} />
      <View style={[styles.sparkA, { width: size * 0.22, height: size, left: size * 0.39, borderRadius: size }]} />
    </Animated.View>
  );
}

function Cloud({ mapW, mapH, y, size, duration, start }: { mapW: number; mapH: number; y: number; size: number; duration: number; start: number }) {
  const t = useLoop(duration, start);
  const s = mapW * size;
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: y * mapH,
        left: 0,
        fontSize: s,
        lineHeight: s * 1.15,
        opacity: 0.55,
        zIndex: 6,
        transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-s * 1.3, mapW + s * 0.2] }) }],
      }}
    >
      ☁️
    </Animated.Text>
  );
}

/** A small flock that crosses the map now and then */
function Birds({ mapW, mapH }: { mapW: number; mapH: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const [flight, setFlight] = useState<{ y: number; rtl: boolean } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        setFlight({ y: 0.12 + Math.random() * 0.6, rtl: Math.random() < 0.5 });
        t.setValue(0);
        Animated.timing(t, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }).start(() => {
          setFlight(null);
          next();
        });
      }, 6000 + Math.random() * 9000);
    };
    next();
    return () => clearTimeout(timer);
  }, [t]);
  if (!flight) return null;
  const size = Math.max(10, mapW * 0.035);
  const from = flight.rtl ? mapW + size * 3 : -size * 4;
  const to = flight.rtl ? -size * 4 : mapW + size * 3;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: flight.y * mapH,
        left: 0,
        zIndex: 7,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) },
          { translateY: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -size, 0, -size * 0.6, 0] }) },
        ],
      }}
    >
      {[0, 1, 2].map((i) => (
        <Bird key={i} size={size * (i === 0 ? 1 : 0.8)} dx={i === 0 ? 0 : size * 1.3 * (flight.rtl ? 1 : -1)} dy={i === 0 ? 0 : (i === 1 ? -1 : 1) * size * 0.9} />
      ))}
    </Animated.View>
  );
}

/** A simple flapping "v" (a gull seen from far away) */
function Bird({ size, dx, dy }: { size: number; dx: number; dy: number }) {
  const flap = useLoop(420 + Math.random() * 120);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: dx,
        top: dy,
        transform: [{ scaleY: flap.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, -0.4, 1] }) }],
      }}
    >
      <Svg width={size} height={size * 0.5} viewBox="0 0 20 10">
        <Path d="M1 2 Q6 0 10 7 Q14 0 19 2" stroke="#1E3A8A" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Animated.View>
  );
}

/** Where the child tapped the water: a ring spreads, drops jump, maybe a fish */
function Splash({ x, y, size, fish, onDone }: { x: number; y: number; size: number; fish?: string; onDone: () => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: fish ? 1100 : 750, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
      {[0, 1].map((i) => (
        <Animated.View
          key={i}
          style={[
            styles.ring,
            {
              width: size,
              height: size * 0.5,
              left: -size / 2,
              top: -size * 0.25,
              borderRadius: size,
              opacity: t.interpolate({ inputRange: [0, 0.2 + i * 0.2, 1], outputRange: [0, 0.9, 0] }),
              transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1 + i * 0.5] }) }],
            },
          ]}
        />
      ))}
      {[-1, 0, 1].map((d) => (
        <Animated.View
          key={`d${d}`}
          style={[
            styles.drop,
            {
              width: size * 0.09,
              height: size * 0.12,
              left: -size * 0.045,
              top: -size * 0.06,
              borderRadius: size,
              opacity: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, d * size * 0.35] }) },
                { translateY: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -size * 0.45, -size * 0.05] }) },
              ],
            },
          ]}
        />
      ))}
      {fish && (
        <Animated.Text
          style={{
            position: 'absolute',
            left: -size * 0.3,
            top: -size * 0.4,
            fontSize: size * 0.55,
            opacity: t.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [size * 0.1, -size * 0.8, size * 0.1] }) },
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.3, size * 0.3] }) },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '60deg'] }) },
            ],
          }}
        >
          {fish}
        </Animated.Text>
      )}
    </View>
  );
}

export function MapLife({ mapW, mapH }: { mapW: number; mapH: number }) {
  const [splashes, setSplashes] = useState<Array<{ id: number; x: number; y: number; fish?: string }>>([]);
  const taps = useRef(0);
  const u = Math.min(mapW, mapH);

  type Measurable = { measureInWindow: (cb: (x: number, y: number) => void) => void };
  const water = useRef<Measurable | null>(null);
  const onWater = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    // Where on the map: page position minus the map's own (locationX is not reliable on web)
    water.current?.measureInWindow(
      (mx, my) => splashAt(pageX - mx, pageY - my)
    );
  };
  const splashAt = (x: number, y: number) => {
    taps.current += 1;
    // Every third tap (and some lucky ones) a fish jumps out
    const fish = taps.current % 3 === 0 || Math.random() < 0.2 ? JUMPERS[taps.current % JUMPERS.length] : undefined;
    const id = Date.now() + Math.random();
    setSplashes((s) => [...s.slice(-4), { id, x, y, fish }]);
    void playEffect('pop', 0.4);
  };

  return (
    <>
      {/* The water takes taps that miss the islands */}
      <Pressable ref={water as never} style={StyleSheet.absoluteFill} onPress={onWater} accessibilityLabel="Splash in the sea" accessibilityRole="button" />
      {WAVES.map(([x, y], i) => (
        <Wave key={i} x={x * mapW} y={y * mapH} w={u * 0.08} />
      ))}
      {SPARKLES.map(([x, y], i) => (
        <Sparkle key={i} x={x * mapW} y={y * mapH} size={u * 0.03} />
      ))}
      {splashes.map((s) => (
        <Splash
          key={s.id}
          x={s.x}
          y={s.y}
          size={u * 0.16}
          fish={s.fish}
          onDone={() => setSplashes((all) => all.filter((x) => x.id !== s.id))}
        />
      ))}
      {CLOUDS.map((c, i) => (
        <Cloud key={i} mapW={mapW} mapH={mapH} {...c} />
      ))}
      <Birds mapW={mapW} mapH={mapH} />
    </>
  );
}

const styles = StyleSheet.create({
  sparkA: { position: 'absolute', backgroundColor: '#FFFFFF' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF' },
  drop: { position: 'absolute', backgroundColor: '#E0F7FF' },
});
