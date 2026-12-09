import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { playEffect } from '@/lib/sfx';

/** The meadow's little things: each one answers a touch */

export const shake = (v: Animated.Value) =>
  Animated.sequence([
    Animated.timing(v, { toValue: 1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: -1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: 1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: 0, duration: 90, useNativeDriver: true }),
  ]);

/** A tree that sways in the breeze, and shakes off leaves when tapped */
function TreeImpl({
  x,
  y,
  size,
  dark,
  onBurst,
}: {
  x: number;
  y: number;
  size: number;
  dark?: boolean;
  onBurst: (x: number, y: number, e: string[]) => void;
}) {
  const sway = useRef(new Animated.Value(0)).current;
  const shakeV = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 1800 + size * 10, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 1800 + size * 10, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [sway, size]);
  const w = size * 2.2;
  const h = size * 2.6;
  return (
    <Pressable
      onPress={() => {
        shake(shakeV).start();
        void playEffect('pop', 0.35);
        onBurst(x, y - h * 0.6, ['🍃', '🍃', '🍎']);
      }}
      accessibilityLabel="Tree"
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      <Animated.View
        style={{
          transformOrigin: 'center bottom',
          transform: [
            { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ['-2.5deg', '2.5deg'] }) },
            { rotate: shakeV.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) },
          ],
        }}
      >
        <Svg width={w} height={h} viewBox="0 0 110 130">
          <Ellipse cx={55} cy={126} rx={34} ry={5} fill="#1F5F2A" opacity={0.25} />
          <Rect x={48} y={78} width={14} height={48} rx={4} fill="#8B5A2B" />
          <Circle cx={55} cy={52} r={40} fill={dark ? '#2F8A3E' : '#3FA34D'} />
          <Circle cx={30} cy={66} r={24} fill={dark ? '#2F8A3E' : '#3FA34D'} />
          <Circle cx={80} cy={66} r={24} fill={dark ? '#2F8A3E' : '#3FA34D'} />
          <Circle cx={44} cy={38} r={16} fill={dark ? '#3FA34D' : '#5BC26A'} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A flower that pops when tapped */
function FlowerImpl({
  x,
  y,
  color,
  size,
  onBurst,
}: {
  x: number;
  y: number;
  color: string;
  size: number;
  onBurst: (x: number, y: number, e: string[]) => void;
}) {
  const pop = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      onPress={() => {
        Animated.sequence([
          Animated.timing(pop, { toValue: 1.5, duration: 120, useNativeDriver: true }),
          Animated.spring(pop, { toValue: 1, friction: 3, useNativeDriver: true }),
        ]).start();
        void playEffect('pop', 0.4);
        onBurst(x, y - size * 0.4, ['✨', '✨']);
      }}
      hitSlop={10}
      accessibilityLabel="Flower"
      style={[styles.abs, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {[0, 72, 144, 216, 288].map((a) => (
            <Circle key={a} cx={12 + 6 * Math.cos((a * Math.PI) / 180)} cy={12 + 6 * Math.sin((a * Math.PI) / 180)} r={4.5} fill={color} />
          ))}
          <Circle cx={12} cy={12} r={3.5} fill="#FFD93D" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A butterfly on a lazy loop over the meadow */
function ButterflyImpl({ x0 = 0, width, height, seed }: { x0?: number; width: number; height: number; seed: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const flap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: 14000 + (seed % 3) * 5000, easing: Easing.linear, useNativeDriver: true }));
    const f = Animated.loop(
      Animated.sequence([
        Animated.timing(flap, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.timing(flap, { toValue: 0, duration: 140, useNativeDriver: true }),
      ])
    );
    a.start();
    f.start();
    return () => {
      a.stop();
      f.stop();
    };
  }, [t, flap, seed]);
  const steps = 9;
  const xs = Array.from({ length: steps }, (_, i) => x0 + (seed % 2 ? 0.9 - 0.8 * Math.abs(Math.sin(i * 0.7)) : 0.1 + 0.8 * Math.abs(Math.sin(i * 0.55))) * width);
  const ys = Array.from({ length: steps }, (_, i) => (0.15 + 0.7 * Math.abs(Math.cos(i * (seed % 2 ? 0.45 : 0.6)))) * height);
  const input = xs.map((_, i) => i / (steps - 1));
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.abs,
        {
          fontSize: 24,
          left: 0,
          top: 0,
          transform: [
            { translateX: t.interpolate({ inputRange: input, outputRange: xs }) },
            { translateY: t.interpolate({ inputRange: input, outputRange: ys }) },
            { scaleX: flap.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
          ],
        },
      ]}
    >
      🦋
    </Animated.Text>
  );
}

/** A few emoji flying up and out from a point */
export function Burst({ x, y, emojis, size }: { x: number; y: number; emojis: string[]; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const dirs = useMemo(
    () => emojis.map((_, i) => ({ dx: (i - (emojis.length - 1) / 2) * size * 1.3 + (Math.random() - 0.5) * size, dy: -size * (1.6 + Math.random()) })),
    [emojis, size]
  );
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  return (
    <>
      {emojis.map((e, i) => (
        <Animated.Text
          key={i}
          pointerEvents="none"
          style={[
            styles.abs,
            {
              left: x - size / 2,
              top: y - size / 2,
              fontSize: size,
              zIndex: 40,
              opacity: t.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dirs[i].dx] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, dirs[i].dy] }) },
              ],
            },
          ]}
        >
          {e}
        </Animated.Text>
      ))}
    </>
  );
}

/** A smooth curve through the points (Catmull-Rom as cubic Béziers) */
export function smoothPath(p: Array<{ x: number; y: number }>): string {
  let d = `M ${p[0].x} ${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** The chest; each finished stop puts a gem (in its island's color) in a slot on the front */
export function ChestArt({ size, open, gems }: { size: number; open: boolean; gems: Array<string | null> }) {
  const h = size * 0.9;
  return (
    <Svg width={size} height={h} viewBox="0 0 100 90">
      <Ellipse cx={50} cy={86} rx={44} ry={5} fill="#1F5F2A" opacity={0.3} />
      {open && <Circle cx={50} cy={30} r={30} fill="#FFF3B0" opacity={0.85} />}
      <Rect x={8} y={40} width={84} height={44} rx={7} fill="#B7742F" stroke="#6B3F17" strokeWidth={4} />
      {open ? (
        <>
          <Path d="M10 40 L22 8 L90 8 L90 40z" fill="#D18B3E" stroke="#6B3F17" strokeWidth={4} strokeLinejoin="round" />
          <Circle cx={36} cy={42} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
          <Circle cx={52} cy={38} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
          <Circle cx={66} cy={43} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
        </>
      ) : (
        <Path d="M8 40 Q50 2 92 40z" fill="#D18B3E" stroke="#6B3F17" strokeWidth={4} strokeLinejoin="round" />
      )}
      {gems.map((g, i) => (
        <Circle key={i} cx={30 + i * 20} cy={64} r={7} fill={g ?? '#7A4A1E'} stroke={g ? '#FFFFFF' : '#5A3412'} strokeWidth={g ? 2.5 : 2} />
      ))}
    </Svg>
  );
}


/** Tickets and sparkles bursting out of the opened chest */
export function ChestBurst({ x, y, size, emojis = ['🎟️', '🎟️', '✨'] }: { x: number; y: number; size: number; emojis?: string[] }) {
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const d = size * (2.4 + Math.random() * 1.8);
        return { e: emojis[i % emojis.length], dx: Math.cos(a) * d, dy: Math.sin(a) * d - size };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size]
  );
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  return (
    <View pointerEvents="none" style={[styles.abs, { left: 0, top: 0, zIndex: 90 }]}>
      {pieces.map((p, i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            left: x - size / 2,
            top: y - size / 2,
            fontSize: size,
            opacity: t.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
            ],
          }}
        >
          {p.e}
        </Animated.Text>
      ))}
    </View>
  );
}

/** A soft warm light (the campfire, a window at night) that flickers */
function GlowImpl({ x, y, r, color = '#FFB347', flicker = true }: { x: number; y: number; r: number; color?: string; flicker?: boolean }) {
  const t = useRef(new Animated.Value(1)).current;
  const id = useRef(`glow${Math.round(Math.random() * 1e6)}`).current;
  useEffect(() => {
    if (!flicker) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 0.75, duration: 260, useNativeDriver: true }),
        Animated.timing(t, { toValue: 1, duration: 340, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.85, duration: 200, useNativeDriver: true }),
        Animated.timing(t, { toValue: 1, duration: 300, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, flicker]);
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { left: x - r, top: y - r, width: r * 2, height: r * 2, opacity: t }]}>
      <Svg width={r * 2} height={r * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.75} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.3} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** A firefly drifting in a lazy loop, blinking */
function FireflyImpl({ x, y, range, seed }: { x: number; y: number; range: number; seed: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const drift = Animated.loop(Animated.timing(t, { toValue: 1, duration: 7000 + (seed % 5) * 1500, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(
      Animated.sequence([
        Animated.delay((seed % 4) * 400),
        Animated.timing(blink, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 0.15, duration: 700, useNativeDriver: true }),
        Animated.delay(600 + (seed % 3) * 500),
      ])
    );
    drift.start();
    b.start();
    return () => {
      drift.stop();
      b.stop();
    };
  }, [t, blink, seed]);
  const steps = 7;
  const input = Array.from({ length: steps }, (_, i) => i / (steps - 1));
  const xs = input.map((f, i) => (i === steps - 1 ? 0 : Math.sin(f * Math.PI * 2 + seed) * range));
  const ys = input.map((f, i) => (i === steps - 1 ? 0 : Math.sin(f * Math.PI * 4 + seed * 2) * range * 0.5));
  xs[0] = 0;
  ys[0] = 0;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: x - 14,
          top: y - 14,
          width: 28,
          height: 28,
          opacity: blink,
          transform: [{ translateX: t.interpolate({ inputRange: input, outputRange: xs }) }, { translateY: t.interpolate({ inputRange: input, outputRange: ys }) }],
        },
      ]}
    >
      <Svg width={28} height={28}>
        <Circle cx={14} cy={14} r={13} fill="#FFF59D" opacity={0.3} />
        <Circle cx={14} cy={14} r={7} fill="#FFF59D" opacity={0.55} />
        <Circle cx={14} cy={14} r={4} fill="#FFFFF0" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
});

/**
 * A round bush. Tap it and something comes out: a bunny peeks, a bird flies
 * off, or (one bush a day) a hidden ticket.
 */
function BushImpl({
  x,
  y,
  size,
  hasTicket,
  critter,
  onTicket,
}: {
  x: number;
  y: number;
  size: number;
  hasTicket: boolean;
  critter: 'bunny' | 'bird' | 'hedgehog';
  onTicket: () => void;
}) {
  const shakeV = useRef(new Animated.Value(0)).current;
  const peek = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const [out, setOut] = React.useState<string | null>(null);
  const busy = useRef(false);
  const w = size * 1.6;
  const h = size;

  const tap = () => {
    shake(shakeV).start();
    void playEffect('pop', 0.35);
    if (busy.current) return;
    busy.current = true;
    if (hasTicket) {
      setOut('🎟️');
      fly.setValue(0);
      Animated.timing(fly, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
        setOut(null);
        busy.current = false;
      });
      onTicket();
      return;
    }
    if (critter === 'bird') {
      setOut('🐦');
      fly.setValue(0);
      Animated.timing(fly, { toValue: 1, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
        setOut(null);
        busy.current = false;
      });
      return;
    }
    setOut(critter === 'bunny' ? '🐰' : '🦔');
    peek.setValue(0);
    Animated.sequence([
      Animated.spring(peek, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(peek, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => {
      setOut(null);
      busy.current = false;
    });
  };

  const isFlyer = out === '🐦' || out === '🎟️';
  return (
    <Pressable
      onPress={tap}
      accessibilityLabel="Bush"
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      {out && !isFlyer && (
        <Animated.Text
          style={[
            styles.abs,
            {
              fontSize: size * 0.55,
              left: w * 0.3,
              top: 0,
              transform: [{ translateY: peek.interpolate({ inputRange: [0, 1], outputRange: [size * 0.3, -size * 0.45] }) }],
            },
          ]}
        >
          {out}
        </Animated.Text>
      )}
      <Animated.View
        style={{
          transformOrigin: 'center bottom',
          transform: [{ rotate: shakeV.interpolate({ inputRange: [-1, 1], outputRange: ['-7deg', '7deg'] }) }],
        }}
      >
        <Svg width={w} height={h} viewBox="0 0 160 100">
          <Ellipse cx={80} cy={95} rx={70} ry={6} fill="#1F5F2A" opacity={0.25} />
          <Circle cx={45} cy={62} r={34} fill="#3E9D4B" />
          <Circle cx={112} cy={60} r={36} fill="#3E9D4B" />
          <Circle cx={80} cy={45} r={40} fill="#4CB25A" />
          <Circle cx={66} cy={32} r={14} fill="#6CCB78" />
          <Circle cx={40} cy={60} r={5} fill="#FF6B8A" />
          <Circle cx={118} cy={50} r={5} fill="#FF6B8A" />
          <Circle cx={92} cy={70} r={5} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
      {out && isFlyer && (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.abs,
            {
              fontSize: size * (out === '🎟️' ? 0.8 : 0.5),
              left: w * 0.35,
              top: 0,
              zIndex: 50,
              opacity: fly.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, out === '🎟️' ? 0 : size * 2.5] }) },
                { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, -size * (out === '🎟️' ? 1.8 : 3)] }) },
                { scale: fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, out === '🎟️' ? 1.6 : 1, 1.2] }) },
                { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: ['0deg', out === '🎟️' ? '720deg' : '-15deg'] }) },
              ],
            },
          ]}
        >
          {out}
        </Animated.Text>
      )}
    </Pressable>
  );
}

/** Small sparkles that twinkle where something can be found */
function TwinkleImpl({ x, y, size, delay = 0 }: { x: number; y: number; size: number; delay?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(t, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.delay(1600),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, delay]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: x - size / 2,
          top: y - size / 2,
          fontSize: size,
          opacity: t,
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.1] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }],
        },
      ]}
    >
      ✨
    </Animated.Text>
  );
}

/** Memoized: the meadow re-renders often (footprints, sparkles); scenery needn't */
export const Tree = React.memo(TreeImpl);
export const Flower = React.memo(FlowerImpl);
export const Butterfly = React.memo(ButterflyImpl);
export const Glow = React.memo(GlowImpl);
export const Firefly = React.memo(FireflyImpl);
export const Bush = React.memo(BushImpl);
export const Twinkle = React.memo(TwinkleImpl);
