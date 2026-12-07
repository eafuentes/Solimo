import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop as GradStop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/Text';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { currentStop, type DailyPath } from '@/lib/dailyPath';
import { TAP_LINES } from '@/lib/kaitenLines';
import { playEffect } from '@/lib/sfx';
import { isSpeaking, say } from '@/lib/speech';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;
/** Walking speed, in points per second */
const WALK_SPEED = 300;
const HOP_MS = 340;

/** Where things sit on the trail, as fractions of the trail box: start, 3 stops, chest */
const POINTS = [
  { x: 0.5, y: 1.02 },
  { x: 0.27, y: 0.8 },
  { x: 0.73, y: 0.57 },
  { x: 0.3, y: 0.35 },
  { x: 0.6, y: 0.15 },
];

/** Where Kaiten stood (as fractions of the screen), so he is still there when the child comes back */
let lastSpot: { fx: number; fy: number } | null = null;
/** Stops finished the last time the trail was shown: a new one gets a little celebration */
let lastDone: number | null = null;

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

interface Props {
  width: number;
  height: number;
  path: DailyPath;
  onStopPress: (index: number) => void;
  onChestPress: () => void;
}

/**
 * Today's trail, made for small hands:
 * - tap anywhere on the meadow and Kaiten walks there; tap a stop and he walks
 *   to it, then the game opens (the child steers the character),
 * - tap Kaiten and he giggles and says something,
 * - every stop is open, in any order; the glowing one is only a suggestion,
 * - trees shake, flowers pop, butterflies flutter: everything answers a touch,
 * - the chest shows a gem slot per stop, filling as stops are finished.
 */
export function AdventureTrail({ width, height, path, onStopPress, onChestPress }: Props) {
  const suggested = currentStop(path);
  const allDone = suggested >= path.stops.length;

  const boxW = Math.min(width, height * 1.05);
  const boxH = height;
  const left = (width - boxW) / 2;
  const pt = (i: number) => ({ x: left + POINTS[i].x * boxW, y: POINTS[i].y * boxH });
  const stopSize = Math.round(Math.max(68, Math.min(boxW * 0.21, boxH * 0.15, 150)));
  const kaitenH = stopSize * 1.55;
  const kaitenW = kaitenH * ASPECT;

  const trailD = useMemo(() => smoothPath(POINTS.map((_, i) => pt(i))), [width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where Kaiten's feet go to visit a stop: beside it, toward the middle of the screen */
  const besideStop = (i: number) => {
    const p = pt(i + 1);
    const side = p.x < width / 2 ? 1 : -1;
    return { x: p.x + side * stopSize * 0.8, y: p.y + stopSize * 0.5 };
  };
  const besideChest = () => {
    const c = pt(4);
    return { x: c.x - stopSize * 1.15, y: c.y + stopSize * 0.6 };
  };
  const startSpot = () => {
    if (lastSpot) return { x: lastSpot.fx * width, y: lastSpot.fy * height };
    return allDone ? besideChest() : besideStop(suggested);
  };

  // Kaiten's feet position (he is drawn above it), facing, hop and squash
  const feet = useRef(new Animated.ValueXY(startSpot())).current;
  const feetNow = useRef(startSpot());
  const facing = useRef(new Animated.Value(1)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(1)).current;
  const walking = useRef(false);
  const [bursts, setBursts] = useState<Array<{ id: number; x: number; y: number; emojis: string[] }>>([]);
  const tapCount = useRef(0);
  const box = useRef<Measurable | null>(null);

  const remember = (p: { x: number; y: number }) => {
    feetNow.current = p;
    lastSpot = { fx: p.x / Math.max(1, width), fy: p.y / Math.max(1, height) };
  };

  const burst = (x: number, y: number, emojis: string[]) => {
    const id = Date.now() + Math.random();
    setBursts((b) => [...b, { id, x, y, emojis }]);
    setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 1100);
  };

  /** Walk (little hops) to a point; then() runs on arrival */
  const walkTo = (to: { x: number; y: number }, then?: () => void) => {
    if (walking.current) return;
    const from = feetNow.current;
    // Keep him on the meadow, fully visible
    const target = {
      x: Math.min(Math.max(to.x, kaitenW / 2 + 4), width - kaitenW / 2 - 4),
      y: Math.min(Math.max(to.y, kaitenH + 4), height - 6),
    };
    const dist = Math.hypot(target.x - from.x, target.y - from.y);
    if (dist < 8) {
      then?.();
      return;
    }
    walking.current = true;
    facing.setValue(target.x >= from.x ? 1 : -1);
    const hops = Math.max(2, Math.round((dist / WALK_SPEED) * 1000 / HOP_MS));
    for (let k = 0; k < hops; k++) setTimeout(() => void playEffect('hop', 0.3), k * HOP_MS);
    const one = Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: HOP_MS / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: HOP_MS / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    Animated.parallel([
      Animated.timing(feet, { toValue: target, duration: hops * HOP_MS, easing: Easing.linear, useNativeDriver: true }),
      Animated.loop(one, { iterations: hops }),
    ]).start(() => {
      walking.current = false;
      remember(target);
      // Land with a little squash
      Animated.sequence([
        Animated.timing(squash, { toValue: 0.9, duration: 80, useNativeDriver: true }),
        Animated.spring(squash, { toValue: 1, friction: 3, useNativeDriver: true }),
      ]).start();
      then?.();
    });
  };

  // Back from a stop that got finished: Kaiten jumps for joy where he is
  useEffect(() => {
    const doneNow = path.done.length;
    if (lastDone !== null && doneNow > lastDone) {
      setTimeout(() => {
        const p = feetNow.current;
        burst(p.x, p.y - kaitenH * 0.7, ['⭐', '🎉', '✨', '⭐']);
        Animated.sequence([
          Animated.timing(hop, { toValue: 1.6, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 1, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]).start();
        void playEffect('pop', 0.6);
      }, 600);
    }
    lastDone = doneNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.done.length]);

  // Keep him in the same place when the screen changes size
  useEffect(() => {
    const p = startSpot();
    feet.setValue(p);
    feetNow.current = p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  // Glow and arrow on the suggested stop; the chest wiggles when it can be opened
  const pulse = useRef(new Animated.Value(0)).current;
  const wiggle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const p = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    p.start();
    let w: Animated.CompositeAnimation | null = null;
    if (allDone && !path.chestOpened) {
      w = Animated.loop(Animated.sequence([shake(wiggle), Animated.delay(1300)]));
      w.start();
    }
    return () => {
      p.stop();
      w?.stop();
    };
  }, [pulse, wiggle, allDone, path.chestOpened]);

  // Tap the meadow: Kaiten walks there
  const onMeadow = (pageX: number, pageY: number) => {
    const node = box.current;
    if (!node) return;
    node.measureInWindow((bx, by) => walkTo({ x: pageX - bx, y: pageY - by }));
  };

  const onStop = (i: number) => {
    if (walking.current) return;
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void playEffect('tap', 0.5);
    const name = getIslandByActivityId(path.stops[i]).islandName;
    void say(path.done.includes(i) ? `Let's play ${name} again!` : `Let's go to ${name}!`, 'chat');
    walkTo(besideStop(i), () => setTimeout(() => onStopPress(i), 250));
  };

  const onChest = () => {
    if (walking.current) return;
    if (allDone || path.chestOpened) {
      walkTo(besideChest(), onChestPress);
      return;
    }
    // Not yet: a locked rattle, and Kaiten says what it needs
    Animated.sequence([shake(wiggle)]).start();
    void playEffect('clink', 0.4);
    const left = path.stops.length - path.done.length;
    void say(`It's locked! Finish ${left} more ${left === 1 ? 'stop' : 'stops'} to open it!`, 'gentle');
  };

  const onKaiten = () => {
    if (walking.current) return;
    const line = TAP_LINES[tapCount.current++ % TAP_LINES.length];
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void playEffect('hop', 0.5);
    Animated.sequence([
      Animated.timing(squash, { toValue: 0.85, duration: 90, useNativeDriver: true }),
      Animated.spring(squash, { toValue: 1, friction: 3, tension: 200, useNativeDriver: true }),
    ]).start();
    Animated.sequence([
      Animated.timing(hop, { toValue: 0.8, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    const p = feetNow.current;
    burst(p.x, p.y - kaitenH * 0.8, line[0] === '👶' ? ['💕', '🍼', '💕'] : ['❤️', '⭐', '💛']);
    if (!isSpeaking()) void say(line[1], 'chat');
  };

  const chest = pt(4);
  const chestW = stopSize * 1.3;

  return (
    <View ref={box as never} style={{ width, height }}>
      {/* The meadow: tapping it moves Kaiten */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={(e) => onMeadow(e.nativeEvent.pageX, e.nativeEvent.pageY)}
        accessibilityLabel="Meadow. Tap to walk Kaiten there"
      >
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
              <GradStop offset="0" stopColor="#A5E09A" />
              <GradStop offset="1" stopColor="#5DB35C" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill="url(#grass)" />
          {/* Grass tufts */}
          {TUFTS.map((t, i) => (
            <Path
              key={i}
              d={`M ${t.x * width - 6} ${t.y * height} l 3 -9 l 3 9 l 3 -11 l 3 11`}
              stroke="#4E9F4C"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          <Path d={trailD} stroke="#DDB66A" strokeWidth={stopSize * 0.62} strokeLinecap="round" fill="none" />
          <Path d={trailD} stroke="#F6D58E" strokeWidth={stopSize * 0.48} strokeLinecap="round" fill="none" />
          <Path d={trailD} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={3} strokeDasharray="2 16" strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>

      {/* Trees and flowers that answer a touch */}
      {TREES.map((t, i) => (
        <Tree key={`t${i}`} x={t.x * width} y={t.y * height} size={Math.min(width, height) * t.r} dark={t.dark} onBurst={burst} />
      ))}
      {FLOWERS.map((f, i) => (
        <Flower key={`f${i}`} x={f.x * width} y={f.y * height} color={f.c} size={Math.max(26, stopSize * 0.3)} onBurst={burst} />
      ))}

      {/* Treasure chest, with a gem slot for each stop */}
      <TouchableOpacity
        onPress={onChest}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={
          path.chestOpened ? 'Treasure chest, opened' : allDone ? 'Open the treasure chest!' : 'Treasure chest, locked'
        }
        style={[styles.abs, { left: chest.x - chestW / 2, top: chest.y - chestW * 0.55, width: chestW, height: chestW * 0.9 }]}
      >
        <Animated.View style={{ transform: [{ rotate: wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-9deg', '9deg'] }) }] }}>
          <ChestArt
            size={chestW}
            open={path.chestOpened}
            gems={path.stops.map((id, i) => (path.done.includes(i) ? getIslandByActivityId(id).accentColor : null))}
          />
        </Animated.View>
      </TouchableOpacity>

      {/* The three stops: signs on posts. All open; the suggested one glows */}
      {path.stops.map((id, i) => {
        const island = getIslandByActivityId(id);
        const p = pt(i + 1);
        const done = path.done.includes(i);
        const isNext = i === suggested;
        const size = isNext ? Math.round(stopSize * 1.12) : stopSize;
        const postH = size * 0.32;
        return (
          <View key={`${id}-${i}`} style={[styles.abs, { left: p.x - size / 2, top: p.y - size / 2 - postH * 0.6, width: size, alignItems: 'center' }]}>
            {isNext && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.halo,
                  {
                    width: size * 1.35,
                    height: size * 1.35,
                    borderRadius: size,
                    top: -size * 0.175,
                    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] }),
                    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }],
                  },
                ]}
              />
            )}
            <TouchableOpacity
              onPress={() => onStop(i)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Stop ${i + 1}: ${island.islandName}${done ? ', done. Play again' : ''}`}
              style={[
                styles.sign,
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  borderWidth: Math.max(5, size * 0.07),
                  borderColor: done ? '#22C55E' : isNext ? '#FFD93D' : '#FFFFFF',
                },
              ]}
            >
              <Text style={{ fontSize: size * 0.5 }}>{island.emoji}</Text>
              {done && <Text style={[styles.flag, { fontSize: size * 0.34, right: -size * 0.12, top: -size * 0.2 }]}>🚩</Text>}
            </TouchableOpacity>
            <View style={[styles.post, { width: size * 0.12, height: postH }]} />
            <View style={[styles.mound, { width: size * 0.8, height: size * 0.16, borderRadius: size }]} />
            {isNext && (
              <Animated.Text
                pointerEvents="none"
                style={[
                  styles.abs,
                  {
                    fontSize: size * 0.38,
                    width: size,
                    textAlign: 'center',
                    top: -size * 0.62,
                    transform: [{ translateY: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) }],
                  },
                ]}
              >
                👇
              </Animated.Text>
            )}
          </View>
        );
      })}

      {/* Butterflies drifting over the meadow */}
      <Butterfly width={width} height={height} seed={0} />
      <Butterfly width={width} height={height} seed={1} />

      {/* Kaiten: tap him to play */}
      <Animated.View
        style={[
          styles.abs,
          {
            left: -kaitenW / 2,
            top: -kaitenH,
            width: kaitenW,
            height: kaitenH,
            transform: feet.getTranslateTransform(),
          },
        ]}
      >
        <View style={[styles.shadow, { width: kaitenW * 0.8, height: kaitenW * 0.16, left: kaitenW * 0.1, bottom: -kaitenW * 0.05, borderRadius: kaitenW }]} />
        <Pressable onPress={onKaiten} accessibilityRole="button" accessibilityLabel="Kaiten. Tap to play with him" hitSlop={8}>
          <Animated.View
            style={{
              transformOrigin: 'center bottom',
              transform: [
                { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -kaitenH * 0.2] }) },
                { scaleX: facing },
                { scaleY: squash },
              ],
            }}
          >
            <Image source={CUTOUT} style={{ width: kaitenW, height: kaitenH }} resizeMode="contain" />
          </Animated.View>
        </Pressable>
      </Animated.View>

      {bursts.map((b) => (
        <Burst key={b.id} x={b.x} y={b.y} emojis={b.emojis} size={Math.max(22, stopSize * 0.28)} />
      ))}
    </View>
  );
}

const shake = (v: Animated.Value) =>
  Animated.sequence([
    Animated.timing(v, { toValue: 1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: -1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: 1, duration: 90, useNativeDriver: true }),
    Animated.timing(v, { toValue: 0, duration: 90, useNativeDriver: true }),
  ]);

/** A tree that sways in the breeze, and shakes off leaves when tapped */
function Tree({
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
function Flower({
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
function Butterfly({ width, height, seed }: { width: number; height: number; seed: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const flap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: 14000 + seed * 5000, easing: Easing.linear, useNativeDriver: true }));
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
  const xs = Array.from({ length: steps }, (_, i) => (seed ? 0.9 - 0.8 * Math.abs(Math.sin(i * 0.7)) : 0.1 + 0.8 * Math.abs(Math.sin(i * 0.55))) * width);
  const ys = Array.from({ length: steps }, (_, i) => (0.15 + 0.7 * Math.abs(Math.cos(i * (seed ? 0.45 : 0.6)))) * height);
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
function Burst({ x, y, emojis, size }: { x: number; y: number; emojis: string[]; size: number }) {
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
function smoothPath(p: Array<{ x: number; y: number }>): string {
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
function ChestArt({ size, open, gems }: { size: number; open: boolean; gems: Array<string | null> }) {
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

const TREES = [
  { x: 0.09, y: 0.24, r: 0.06, dark: true },
  { x: 0.92, y: 0.36, r: 0.07 },
  { x: 0.07, y: 0.62, r: 0.055 },
  { x: 0.94, y: 0.8, r: 0.06, dark: true },
  { x: 0.13, y: 0.97, r: 0.05 },
  { x: 0.88, y: 0.12, r: 0.05 },
];
const FLOWERS = [
  { x: 0.18, y: 0.3, c: '#FF8FB1' },
  { x: 0.84, y: 0.48, c: '#FFFFFF' },
  { x: 0.2, y: 0.66, c: '#FFB547' },
  { x: 0.78, y: 0.9, c: '#FF8FB1' },
  { x: 0.45, y: 0.47, c: '#C4B5FD' },
  { x: 0.62, y: 0.76, c: '#FFFFFF' },
];
const TUFTS = [
  { x: 0.3, y: 0.12 }, { x: 0.75, y: 0.27 }, { x: 0.15, y: 0.45 }, { x: 0.55, y: 0.38 },
  { x: 0.85, y: 0.62 }, { x: 0.35, y: 0.6 }, { x: 0.68, y: 0.95 }, { x: 0.25, y: 0.86 },
];

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  halo: { position: 'absolute', backgroundColor: '#FFE873' },
  sign: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 6,
    zIndex: 2,
  },
  flag: { position: 'absolute' },
  post: { backgroundColor: '#8B5A2B', marginTop: -4, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  mound: { backgroundColor: '#4E9F4C', marginTop: -4, opacity: 0.6 },
  shadow: { position: 'absolute', backgroundColor: 'rgba(15, 23, 42, 0.22)' },
});
