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

const WOOD = '#A0622D';
const WOOD_LIGHT = '#C27C3A';
const WOOD_DARK = '#5A3412';
const GOLD = '#F6C343';
const GOLD_EDGE = '#B7791F';

/**
 * A pirate treasure chest: a rounded lid, gold bands and a big gold lock.
 * Each finished stop puts a gem (in its island's color) in a slot on the lid;
 * open, it's full of gold coins.
 */
export function ChestArt({ size, open, gems }: { size: number; open: boolean; gems: Array<string | null> }) {
  const h = size * 0.9;
  const gemX = (i: number) => 50 + (i - (gems.length - 1) / 2) * 17;
  return (
    <Svg width={size} height={h} viewBox="0 0 100 90">
      <Ellipse cx={50} cy={86} rx={44} ry={5} fill="#1F5F2A" opacity={0.3} />
      {open ? (
        <>
          <Circle cx={50} cy={30} r={32} fill="#FFF3B0" opacity={0.85} />
          {/* The lid, thrown back: its inside shows */}
          <Path d="M10 46 L16 8 Q50 0 84 8 L90 46 Z" fill={WOOD_DARK} stroke={WOOD_DARK} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M16 8 Q50 0 84 8" fill="none" stroke={GOLD} strokeWidth={5} strokeLinecap="round" />
          {/* Gold heaped up inside */}
          {[
            [24, 42], [34, 36], [46, 33], [58, 35], [70, 38], [78, 43], [30, 44], [42, 41], [54, 40], [66, 43],
          ].map(([cx, cy], i) => (
            <Circle key={i} cx={cx} cy={cy} r={7} fill={GOLD} stroke={GOLD_EDGE} strokeWidth={1.8} />
          ))}
          {gems.map((g, i) =>
            g ? <Path key={i} d={`M${gemX(i)} ${22 + (i % 2) * 6} l6 6 l-6 7 l-6 -7z`} fill={g} stroke="#FFFFFF" strokeWidth={2} /> : null
          )}
        </>
      ) : (
        <>
          {/* Rounded lid */}
          <Path d="M8 46 V30 Q8 10 50 10 Q92 10 92 30 V46 Z" fill={WOOD_LIGHT} stroke={WOOD_DARK} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M16 17 L24 13 V46 H16 Z M76 13 L84 17 V46 H76 Z" fill={GOLD} stroke={GOLD_EDGE} strokeWidth={1.8} strokeLinejoin="round" />
          {/* Gem slots on the lid: one fills in per finished stop */}
          {gems.map((g, i) => (
            <Circle key={i} cx={gemX(i)} cy={29} r={6.5} fill={g ?? WOOD_DARK} stroke={g ? '#FFFFFF' : GOLD_EDGE} strokeWidth={g ? 2.5 : 2} />
          ))}
        </>
      )}
      {/* The box: planks, gold bands, a gold rim */}
      <Rect x={8} y={45} width={84} height={39} rx={5} fill={WOOD} stroke={WOOD_DARK} strokeWidth={3} />
      <Path d="M10 58 H90 M10 71 H90" stroke="#7A4A1E" strokeWidth={2} />
      <Rect x={16} y={46} width={8} height={37} fill={GOLD} stroke={GOLD_EDGE} strokeWidth={1.8} />
      <Rect x={76} y={46} width={8} height={37} fill={GOLD} stroke={GOLD_EDGE} strokeWidth={1.8} />
      <Rect x={6} y={42} width={88} height={7} rx={2.5} fill={GOLD} stroke={GOLD_EDGE} strokeWidth={1.8} />
      {[20, 80].map((x) => (
        <React.Fragment key={x}>
          <Circle cx={x} cy={55} r={1.6} fill={GOLD_EDGE} />
          <Circle cx={x} cy={76} r={1.6} fill={GOLD_EDGE} />
        </React.Fragment>
      ))}
      {/* The lock */}
      <Rect x={40} y={42} width={20} height={22} rx={4} fill={GOLD} stroke={GOLD_EDGE} strokeWidth={2} />
      {!open && (
        <>
          <Circle cx={50} cy={51} r={3.4} fill="#3B2410" />
          <Path d="M48.3 52 h3.4 l1.2 7 h-5.8 z" fill="#3B2410" />
        </>
      )}
    </Svg>
  );
}

/**
 * "Over here!": a glow behind something to tap and a finger pointing at it.
 * The finger comes from the side or from above, wherever there's room.
 */
export function SpotPointer({
  x,
  y,
  size,
  pulse,
  from = 'right',
}: {
  /** Center of the thing, in world coordinates */
  x: number;
  y: number;
  size: number;
  pulse: Animated.Value;
  from?: 'right' | 'above';
}) {
  const finger = size * 0.4;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: x - size * 0.75,
            top: y - size * 0.6,
            width: size * 1.5,
            height: size * 1.2,
            borderRadius: size,
            backgroundColor: '#FFE873',
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.7] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) }],
          },
        ]}
      />
      <Animated.Text
        pointerEvents="none"
        style={[
          styles.abs,
          from === 'right'
            ? {
                left: x + size * 0.55,
                top: y - finger * 0.6,
                fontSize: finger,
                transform: [{ translateX: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.12] }) }],
              }
            : {
                left: x - finger * 0.6,
                top: y - size * 0.6 - finger * 1.3,
                fontSize: finger,
                transform: [{ translateY: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) }],
              },
        ]}
      >
        {from === 'right' ? '👈' : '👇'}
      </Animated.Text>
    </>
  );
}

/** The chest, once it can be opened. (The finger is beside it, not above: at
 *  the end of the trail the chest sits near the top of the screen.) */
export function ChestPointer({ x, y, size, pulse, from = 'right' }: { x: number; y: number; size: number; pulse: Animated.Value; from?: 'right' | 'above' }) {
  return <SpotPointer x={x} y={y - size * 0.1} size={size} pulse={pulse} from={from} />;
}

/** A little moon over the opened chest: a new trail comes tomorrow */
export function TomorrowMoon({ x, y, size, pulse }: { x: number; y: number; size: number; pulse: Animated.Value }) {
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: x + size * 0.3,
          top: y - size * 0.95,
          fontSize: size * 0.32,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }),
          transform: [{ rotate: pulse.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] }) }],
        },
      ]}
    >
      🌙
    </Animated.Text>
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
