import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop as GradStop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { currentStop, type DailyPath } from '@/lib/dailyPath';
import { playEffect } from '@/lib/sfx';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;

/** Where things sit on the trail, as fractions of the trail box: start, 3 stops, chest */
const POINTS = [
  { x: 0.5, y: 1.02 },
  { x: 0.27, y: 0.8 },
  { x: 0.73, y: 0.57 },
  { x: 0.3, y: 0.35 },
  { x: 0.6, y: 0.15 },
];

/** Where Kaiten stood last time the trail was shown: he walks on from there */
let lastKaitenAt: number | null = null;

interface Props {
  width: number;
  height: number;
  path: DailyPath;
  onStopPress: (index: number) => void;
  onChestPress: () => void;
}

/**
 * Today's trail: a winding sand path up a meadow with three stops and a
 * treasure chest at the top. Finished stops get a check, the next one glows
 * with a bouncing arrow, later ones wait. Kaiten stands at the next stop and
 * hops along the trail when the child comes back from finishing one.
 */
export function AdventureTrail({ width, height, path, onStopPress, onChestPress }: Props) {
  const next = currentStop(path);
  const allDone = next >= path.stops.length;

  // The trail box: tall and centered, so it reads on phones and wide iPads alike
  const boxW = Math.min(width, height * 1.05);
  const boxH = height;
  const left = (width - boxW) / 2;
  const pt = (i: number) => ({ x: left + POINTS[i].x * boxW, y: POINTS[i].y * boxH });
  const stopSize = Math.round(Math.max(68, Math.min(boxW * 0.21, boxH * 0.15, 150)));
  const kaitenH = stopSize * 1.55;
  const kaitenW = kaitenH * ASPECT;

  const trailD = useMemo(() => smoothPath(POINTS.map((_, i) => pt(i))), [width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kaiten stands beside the next stop (or by the chest), on the side toward the middle
  const kaitenSpot = (i: number) => {
    const atChest = i + 1 >= POINTS.length - 1;
    const p = pt(Math.min(i + 1, POINTS.length - 1));
    if (atChest) {
      // Beside the chest, standing on the trail just below it
      return { x: p.x - stopSize * 1.2 - kaitenW / 2, y: p.y + stopSize * 0.95 - kaitenH };
    }
    const side = p.x < width / 2 ? 1 : -1;
    return { x: p.x + side * stopSize * 0.85 - kaitenW / 2, y: p.y + stopSize * 0.5 - kaitenH };
  };

  const pos = useRef(new Animated.ValueXY(kaitenSpot(lastKaitenAt ?? next))).current;
  const hop = useRef(new Animated.Value(0)).current;
  const arrow = useRef(new Animated.Value(0)).current;
  const wiggle = useRef(new Animated.Value(0)).current;

  // Walk (hop) from where he was to the next stop
  useEffect(() => {
    const from = lastKaitenAt ?? next;
    lastKaitenAt = next;
    const to = kaitenSpot(next);
    if (from === next) {
      pos.setValue(to);
      return;
    }
    pos.setValue(kaitenSpot(from));
    const hops = 4;
    for (let k = 0; k < hops; k++) setTimeout(() => void playEffect('hop', 0.35), 400 + k * 380);
    const one = Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    Animated.sequence([
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(pos, { toValue: to, duration: hops * 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.loop(one, { iterations: hops }),
      ]),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next]);

  // Re-place him when the screen changes size (rotation, split view)
  useEffect(() => {
    pos.setValue(kaitenSpot(next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  // The bouncing arrow over the next stop, and the chest wiggling when it can be opened
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(arrow, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(arrow, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const w = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(wiggle, { toValue: -1, duration: 120, useNativeDriver: true }),
        Animated.timing(wiggle, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(wiggle, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.delay(1400),
      ])
    );
    a.start();
    if (allDone && !path.chestOpened) w.start();
    return () => {
      a.stop();
      w.stop();
    };
  }, [arrow, wiggle, allDone, path.chestOpened]);

  const chest = pt(4);
  const chestW = stopSize * 1.25;
  const arrowTarget = allDone ? (path.chestOpened ? null : chest) : pt(next + 1);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
            <GradStop offset="0" stopColor="#9BDB8C" />
            <GradStop offset="1" stopColor="#5DB35C" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#grass)" />
        {/* Trees and bushes along the meadow */}
        {TREES.map((t, i) => (
          <Circle key={i} cx={t.x * width} cy={t.y * height} r={Math.min(width, height) * t.r} fill={t.dark ? '#3F9A45' : '#4FAE51'} />
        ))}
        {/* The trail: a darker edge under the sand */}
        <Path d={trailD} stroke="#DDB66A" strokeWidth={stopSize * 0.62} strokeLinecap="round" fill="none" />
        <Path d={trailD} stroke="#F6D58E" strokeWidth={stopSize * 0.48} strokeLinecap="round" fill="none" />
        <Path
          d={trailD}
          stroke="#FFFFFF"
          strokeOpacity={0.6}
          strokeWidth={3}
          strokeDasharray="2 16"
          strokeLinecap="round"
          fill="none"
        />
        {/* Flowers */}
        {FLOWERS.map((f, i) => (
          <Circle key={`f${i}`} cx={f.x * width} cy={f.y * height} r={5} fill={f.c} />
        ))}
      </Svg>

      {/* Treasure chest at the end of the trail */}
      <TouchableOpacity
        onPress={onChestPress}
        disabled={!allDone}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={
          path.chestOpened ? 'Treasure chest, opened' : allDone ? 'Open the treasure chest!' : 'Treasure chest, finish the trail to open it'
        }
        style={[styles.abs, { left: chest.x - chestW / 2, top: chest.y - chestW * 0.55, width: chestW, height: chestW * 0.9 }]}
      >
        <Animated.View
          style={{
            transform: [{ rotate: wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) }],
          }}
        >
          <ChestArt size={chestW} open={path.chestOpened} />
        </Animated.View>
      </TouchableOpacity>

      {/* The three stops */}
      {path.stops.map((id, i) => {
        const island = getIslandByActivityId(id);
        const p = pt(i + 1);
        const done = path.done.includes(i);
        const isNext = i === next;
        const size = isNext ? Math.round(stopSize * 1.15) : stopSize;
        return (
          <TouchableOpacity
            key={`${id}-${i}`}
            onPress={() => onStopPress(i)}
            disabled={!done && !isNext}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Stop ${i + 1}: ${island.islandName}${done ? ', done' : isNext ? ', play now' : ', locked'}`}
            style={[
              styles.abs,
              styles.stop,
              {
                left: p.x - size / 2,
                top: p.y - size / 2,
                width: size,
                height: size,
                borderRadius: size / 2,
                borderWidth: Math.max(4, size * 0.06),
                backgroundColor: done ? '#22C55E' : isNext ? '#FFD93D' : '#E2E8F0',
                shadowColor: done ? '#15803D' : isNext ? '#CA8A04' : '#94A3B8',
              },
              isNext && styles.stopGlow,
            ]}
          >
            <Text style={{ fontSize: size * 0.45, opacity: done || isNext ? 1 : 0.45 }}>{island.emoji}</Text>
            {done && (
              <View style={[styles.badge, { width: size * 0.38, height: size * 0.38, borderRadius: size * 0.19 }]}>
                <Text style={[styles.badgeText, { fontSize: size * 0.22 }]}>✓</Text>
              </View>
            )}
            {!done && !isNext && <Text style={[styles.lock, { fontSize: size * 0.24 }]}>🔒</Text>}
          </TouchableOpacity>
        );
      })}

      {/* Bouncing arrow over what to tap */}
      {arrowTarget && (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.abs,
            {
              fontSize: stopSize * 0.42,
              width: stopSize,
              textAlign: 'center',
              left: arrowTarget.x - stopSize / 2,
              top: arrowTarget.y - stopSize * (allDone ? 1.05 : 1.2),
              transform: [{ translateY: arrow.interpolate({ inputRange: [0, 1], outputRange: [0, -stopSize * 0.14] }) }],
            },
          ]}
        >
          👇
        </Animated.Text>
      )}

      {/* Kaiten on the trail */}
      <Animated.View
        pointerEvents="none"
        style={[styles.abs, { left: 0, top: 0, width: kaitenW, height: kaitenH, transform: pos.getTranslateTransform() }]}
      >
        <View
          style={[
            styles.shadow,
            { width: kaitenW * 0.8, height: kaitenW * 0.16, left: kaitenW * 0.1, bottom: -kaitenW * 0.04, borderRadius: kaitenW },
          ]}
        />
        <Animated.View
          style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -kaitenH * 0.22] }) }] }}
        >
          <Image source={CUTOUT} style={{ width: kaitenW, height: kaitenH }} resizeMode="contain" />
        </Animated.View>
      </Animated.View>
    </View>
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

function ChestArt({ size, open }: { size: number; open: boolean }) {
  const h = size * 0.9;
  return (
    <Svg width={size} height={h} viewBox="0 0 100 90">
      <Ellipse cx={50} cy={86} rx={44} ry={5} fill="#1F5F2A" opacity={0.3} />
      {open && <Circle cx={50} cy={34} r={30} fill="#FFF3B0" opacity={0.85} />}
      <Rect x={8} y={40} width={84} height={44} rx={7} fill="#B7742F" stroke="#6B3F17" strokeWidth={4} />
      {open ? (
        <Path d="M10 40 L22 8 L90 8 L90 40z" fill="#D18B3E" stroke="#6B3F17" strokeWidth={4} strokeLinejoin="round" />
      ) : (
        <Path d="M8 40 Q50 2 92 40z" fill="#D18B3E" stroke="#6B3F17" strokeWidth={4} strokeLinejoin="round" />
      )}
      {open ? (
        <>
          <Circle cx={36} cy={42} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
          <Circle cx={52} cy={38} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
          <Circle cx={66} cy={43} r={7} fill="#FFD93D" stroke="#B45309" strokeWidth={2} />
        </>
      ) : (
        <Rect x={42} y={34} width={16} height={20} rx={3} fill="#FFD93D" stroke="#6B3F17" strokeWidth={3} />
      )}
    </Svg>
  );
}

const TREES = [
  { x: 0.08, y: 0.18, r: 0.05, dark: true },
  { x: 0.92, y: 0.3, r: 0.06 },
  { x: 0.06, y: 0.55, r: 0.045 },
  { x: 0.94, y: 0.72, r: 0.05, dark: true },
  { x: 0.12, y: 0.9, r: 0.05 },
  { x: 0.88, y: 0.06, r: 0.04 },
  { x: 0.18, y: 0.08, r: 0.035 },
  { x: 0.8, y: 0.95, r: 0.04, dark: true },
  { x: 0.2, y: 0.42, r: 0.03, dark: true },
  { x: 0.84, y: 0.58, r: 0.035 },
];
const FLOWERS = [
  { x: 0.18, y: 0.28, c: '#FF8FB1' },
  { x: 0.84, y: 0.46, c: '#FFFFFF' },
  { x: 0.2, y: 0.64, c: '#FFD93D' },
  { x: 0.8, y: 0.86, c: '#FF8FB1' },
  { x: 0.42, y: 0.48, c: '#FFFFFF' },
  { x: 0.62, y: 0.74, c: '#FFD93D' },
];

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  stop: {
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  stopGlow: { elevation: 10 },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    backgroundColor: '#15803D',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontWeight: '900' },
  lock: { position: 'absolute', right: -2, bottom: -2 },
  shadow: { position: 'absolute', backgroundColor: 'rgba(15, 23, 42, 0.22)' },
});
