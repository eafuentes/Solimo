import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { playEffect } from '@/lib/sfx';

/**
 * The right side of the meadow: a pond full of life (a frog that hops from
 * pad to pad, fish that jump, ducks), then the sea, where the boat waits at
 * the dock to sail to the islands.
 */

interface PondProps {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  onFrog: () => void;
  /** Fish only jump (and splash) while the meadow is on screen */
  active: boolean;
}

const PADS = [
  { fx: -0.45, fy: -0.15 },
  { fx: 0.05, fy: -0.45 },
  { fx: 0.5, fy: 0.05 },
  { fx: -0.05, fy: 0.45 },
];

function PondImpl({ cx, cy, rx, ry, onFrog, active }: PondProps) {
  const padAt = (i: number) => ({ x: cx + PADS[i].fx * rx, y: cy + PADS[i].fy * ry });
  const padR = Math.min(rx, ry) * 0.28;
  const frogSize = padR * 1.3;

  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [fish, setFish] = useState<{ id: number; x: number; y: number; dx: number; e: string } | null>(null);
  const frogPad = useRef(0);
  const frogXY = useRef(new Animated.ValueXY(padAt(0))).current;
  const frogHop = useRef(new Animated.Value(0)).current;
  const frogFace = useRef(new Animated.Value(1)).current;
  const frogBusy = useRef(false);

  useEffect(() => {
    frogXY.setValue(padAt(frogPad.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cx, cy, rx, ry]);

  const ripple = (x: number, y: number) => {
    const id = Date.now() + Math.random();
    setRipples((r) => [...r.slice(-4), { id, x, y }]);
    setTimeout(() => setRipples((r) => r.filter((p) => p.id !== id)), 1000);
  };

  const jumpFish = (x?: number, y?: number) => {
    const a = Math.random() * Math.PI * 2;
    const fx = x ?? cx + Math.cos(a) * rx * 0.45;
    const fy = y ?? cy + Math.sin(a) * ry * 0.4;
    const dx = (Math.random() > 0.5 ? 1 : -1) * rx * 0.35;
    setFish({ id: Date.now(), x: fx, y: fy, dx, e: Math.random() > 0.7 ? '🐠' : '🐟' });
    ripple(fx, fy);
    setTimeout(() => {
      ripple(fx + dx, fy);
      void playEffect('splash', 0.35);
    }, 900);
  };

  // A fish jumps every few seconds on its own, only while home is on screen
  useEffect(() => {
    if (!active) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        jumpFish();
        next();
      }, 4500 + Math.random() * 4000);
    };
    next();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cx, cy, rx, ry, active]);

  const tapWater = (lx: number, ly: number) => {
    const x = cx - rx + lx;
    const y = cy - ry + ly;
    void playEffect('splash', 0.5);
    ripple(x, y);
    if (Math.random() > 0.4) setTimeout(() => jumpFish(x, y), 250);
  };

  const tapFrog = () => {
    if (frogBusy.current) return;
    frogBusy.current = true;
    void playEffect('ribbit', 0.8);
    onFrog();
    const from = padAt(frogPad.current);
    frogPad.current = (frogPad.current + 1 + Math.floor(Math.random() * 2)) % PADS.length;
    const to = padAt(frogPad.current);
    frogFace.setValue(to.x >= from.x ? -1 : 1);
    Animated.parallel([
      Animated.timing(frogXY, { toValue: to, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(frogHop, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(frogHop, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    ]).start(() => {
      ripple(to.x, to.y);
      void playEffect('splash', 0.3);
      frogBusy.current = false;
    });
  };

  return (
    <>
      {/* The water: tap it to splash */}
      <Pressable
        onPress={(e) => tapWater(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        accessibilityLabel="Pond"
        style={[styles.abs, { left: cx - rx, top: cy - ry, width: rx * 2, height: ry * 2 }]}
      >
        <Svg width={rx * 2} height={ry * 2}>
          <Defs>
            <LinearGradient id="pond" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#7FD3F7" />
              <Stop offset="1" stopColor="#3FA7E0" />
            </LinearGradient>
          </Defs>
          <Ellipse cx={rx} cy={ry} rx={rx - 2} ry={ry - 2} fill="#E9D7A6" />
          <Ellipse cx={rx} cy={ry + 3} rx={rx - 12} ry={ry - 12} fill="url(#pond)" />
          <Path d={`M ${rx * 0.4} ${ry * 0.7} q ${rx * 0.1} -8 ${rx * 0.2} 0`} stroke="#FFFFFF" strokeWidth={3} opacity={0.6} fill="none" strokeLinecap="round" />
          <Path d={`M ${rx * 1.2} ${ry * 1.4} q ${rx * 0.1} -8 ${rx * 0.2} 0`} stroke="#FFFFFF" strokeWidth={3} opacity={0.5} fill="none" strokeLinecap="round" />
          {PADS.map((p, i) => (
            <G2 key={i} x={rx + p.fx * rx} y={ry + p.fy * ry} r={padR} flower={i === 2} />
          ))}
          {/* Reeds on the shore */}
          {[0.08, 0.14, 0.9].map((f, i) => (
            <Path key={i} d={`M ${rx * 2 * f} ${ry * 1.5} q -6 -30 ${i % 2 ? 8 : -6} -50`} stroke="#3E8E41" strokeWidth={4} fill="none" strokeLinecap="round" />
          ))}
        </Svg>
      </Pressable>

      {ripples.map((r) => (
        <Ripple key={r.id} x={r.x} y={r.y} size={padR * 2.2} />
      ))}

      <Ducks cx={cx} cy={cy + ry * 0.28} span={rx * 0.55} size={padR * 1.25} />

      {fish && <JumpingFish key={fish.id} {...fish} size={padR * 1.3} height={ry * 1.1} />}

      {/* The frog: tap and it hops to another lily pad */}
      <Animated.View
        style={[
          styles.abs,
          { left: -frogSize / 2, top: -frogSize * 0.8, width: frogSize, height: frogSize, transform: frogXY.getTranslateTransform() },
        ]}
      >
        <Pressable onPress={tapFrog} hitSlop={12} accessibilityRole="button" accessibilityLabel="Frog">
          <Animated.Text
            style={{
              fontSize: frogSize * 0.8,
              textAlign: 'center',
              transform: [
                { translateY: frogHop.interpolate({ inputRange: [0, 1], outputRange: [0, -frogSize * 1.1] }) },
                { scaleX: frogFace },
              ],
            }}
          >
            🐸
          </Animated.Text>
        </Pressable>
      </Animated.View>
    </>
  );
}

function G2({ x, y, r, flower }: { x: number; y: number; r: number; flower?: boolean }) {
  return (
    <>
      <Path
        d={`M ${x} ${y} L ${x + r * 0.9} ${y - r * 0.45} A ${r} ${r * 0.62} 0 1 1 ${x + r * 0.95} ${y + r * 0.1} Z`}
        fill="#4CAF50"
        stroke="#2E7D32"
        strokeWidth={2}
      />
      {flower && (
        <>
          <Circle cx={x - r * 0.3} cy={y - r * 0.1} r={r * 0.22} fill="#FF9EC4" />
          <Circle cx={x - r * 0.3} cy={y - r * 0.1} r={r * 0.09} fill="#FFE066" />
        </>
      )}
    </>
  );
}

function Ripple({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 950, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.abs,
        styles.ripple,
        {
          left: x - size / 2,
          top: y - size * 0.25,
          width: size,
          height: size * 0.5,
          borderRadius: size,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.4] }) }],
        },
      ]}
    />
  );
}

function JumpingFish({ x, y, dx, e, size, height }: { x: number; y: number; dx: number; e: string; size: number; height: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }).start();
  }, [t]);
  const right = dx > 0;
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: x - size / 2,
          top: y - size / 2,
          fontSize: size,
          opacity: t.interpolate({ inputRange: [0, 0.08, 0.92, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -height * 0.55, 0], easing: Easing.inOut(Easing.quad) }) },
            { scaleX: right ? -1 : 1 },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['35deg', '-35deg'] }) },
          ],
        },
      ]}
    >
      {e}
    </Animated.Text>
  );
}

function Ducks({ cx, cy, span, size }: { cx: number; cy: number; span: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const swim = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 2, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    swim.start();
    b.start();
    return () => {
      swim.stop();
      b.stop();
    };
  }, [t, bob]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: cx - size,
          top: cy - size / 2,
          flexDirection: 'row',
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1, 2], outputRange: [-span, span, -span] }) },
            { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
            // 🦆 faces left: flip it while it swims right
            { scaleX: t.interpolate({ inputRange: [0, 0.999, 1, 1.999, 2], outputRange: [-1, -1, 1, 1, -1] }) },
          ],
        },
      ]}
    >
      <Text style={{ fontSize: size }}>🦆</Text>
      <Text style={{ fontSize: size * 0.62, marginTop: size * 0.35 }}>🐥</Text>
    </Animated.View>
  );
}

/** The sea along the meadow's right edge, with a dock and the boat to the islands */
function SeaAndDockImpl({
  seaX,
  width,
  height,
  dockY,
  size,
  onBoat,
  label = '🏝️ Palm Island',
}: {
  label?: string;
  seaX: number;
  width: number;
  height: number;
  dockY: number;
  size: number;
  onBoat: () => void;
}) {
  const wave = useRef(new Animated.Value(0)).current;
  const rock = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const w = Animated.loop(Animated.timing(wave, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: true }));
    const r = Animated.loop(
      Animated.sequence([
        Animated.timing(rock, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(rock, { toValue: -1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    w.start();
    r.start();
    return () => {
      w.stop();
      r.stop();
    };
  }, [wave, rock]);
  const seaW = width - seaX;
  const dockLen = size * 1.6;
  const boatW = size * 1.5;
  const waveRows = Array.from({ length: Math.ceil(height / 70) }, (_, i) => i);

  return (
    <>
      <View pointerEvents="none" style={[styles.abs, { left: seaX, top: 0, width: seaW, height }]}>
        <Svg width={seaW} height={height}>
          <Defs>
            <LinearGradient id="sea" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#5EC8F2" />
              <Stop offset="1" stopColor="#2F8FD8" />
            </LinearGradient>
          </Defs>
          <Path d={`M 26 0 Q 6 ${height * 0.25} 22 ${height * 0.5} T 18 ${height} H ${seaW} V 0 Z`} fill="#F3D58E" />
          <Path d={`M 40 0 Q 20 ${height * 0.25} 36 ${height * 0.5} T 32 ${height} H ${seaW} V 0 Z`} fill="url(#sea)" />
        </Svg>
        {waveRows.map((i) => (
          <Animated.View
            key={i}
            style={[
              styles.abs,
              {
                left: 46 + (i % 2) * 20,
                top: i * 70 + 20,
                opacity: 0.55,
                transform: [{ translateX: wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? -10 : 10, 0] }) }],
              },
            ]}
          >
            <Svg width={seaW} height={12}>
              <Path d={`M0 8 ${Array.from({ length: Math.ceil(seaW / 24) }, () => 'q 6 -8 12 0 t 12 0').join(' ')}`} stroke="#FFFFFF" strokeWidth={2.5} fill="none" />
            </Svg>
          </Animated.View>
        ))}
      </View>

      {/* Dock, then the boat: tap either to sail to the islands */}
      <Pressable
        onPress={onBoat}
        accessibilityRole="button"
        accessibilityLabel={`Boat. Sail to ${label}`}
        style={[styles.abs, { left: seaX - dockLen * 0.75, top: dockY - size * 0.9, width: dockLen + boatW, height: size * 1.4 }]}
      >
        <Svg width={dockLen} height={size * 0.6} style={{ position: 'absolute', left: 0, top: size * 0.7 }}>
          <Rect x={0} y={size * 0.12} width={dockLen} height={size * 0.26} fill="#B7742F" stroke="#6B3F17" strokeWidth={3} rx={4} />
          {Array.from({ length: 6 }, (_, k) => (
            <Line key={k} x1={(dockLen / 6) * k + 6} y1={size * 0.12} x2={(dockLen / 6) * k + 6} y2={size * 0.38} stroke="#8B5A2B" strokeWidth={2} />
          ))}
          <Rect x={dockLen * 0.2} y={size * 0.38} width={6} height={size * 0.22} fill="#6B3F17" />
          <Rect x={dockLen * 0.8} y={size * 0.38} width={6} height={size * 0.22} fill="#6B3F17" />
        </Svg>
        <Animated.View
          style={{
            position: 'absolute',
            left: dockLen * 0.85,
            top: 0,
            transformOrigin: 'center bottom',
            transform: [
              { rotate: rock.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }) },
              { translateY: rock.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 3, 0] }) },
            ],
          }}
        >
          <BoatArt width={boatW} height={size * 1.25} />
        </Animated.View>
        <View style={[styles.boatSign, { left: dockLen * 0.05, top: size * 0.05, paddingHorizontal: size * 0.12, borderRadius: size * 0.12 }]}>
          <Text style={{ fontSize: size * 0.26, fontWeight: '900', color: '#FFFFFF' }}>{label}</Text>
        </View>
      </Pressable>
    </>
  );
}

/** Kaiten's sailboat (120×100 art) */
export function BoatArt({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 120 100">
      <Line x1={58} y1={8} x2={58} y2={72} stroke="#6B3F17" strokeWidth={4} />
      <Path d="M60 10 L104 64 L60 64 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth={2} />
      <Path d="M56 18 L22 64 L56 64 Z" fill="#FFD93D" stroke="#D4A514" strokeWidth={2} />
      <Path d="M58 8 L74 13 L58 18 Z" fill="#FF6B6B" />
      <Path d="M8 70 H112 L98 94 H22 Z" fill="#E85D4A" stroke="#9B2C1F" strokeWidth={3} strokeLinejoin="round" />
      <Circle cx={40} cy={81} r={4} fill="#FFFFFF" />
      <Circle cx={60} cy={81} r={4} fill="#FFFFFF" />
      <Circle cx={80} cy={81} r={4} fill="#FFFFFF" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  ripple: { borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  boatSign: { position: 'absolute', backgroundColor: '#C98A4B', borderWidth: 2, borderColor: '#7A4A1E', paddingVertical: 2 },
});

/** Memoized: the meadow re-renders often (footprints, sparkles); scenery needn't */
export const Pond = React.memo(PondImpl);
export const SeaAndDock = React.memo(SeaAndDockImpl);
