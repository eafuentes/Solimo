import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { Art } from '@/components/art/StickerArt';
import { INK, st } from '@/components/art/style';
import { DinoArt } from './DinoArt';
import { DINOS, dinoById, type DinoId } from '@/lib/dinos';
import { playEffect } from '@/lib/sfx';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;

/** Taps it takes to dig a fossil out */
export const DIG_TAPS = 3;

/** Where each dig site is: its ground point, 0–1 across and down */
const TALL: Record<DinoId, [number, number]> = {
  trex: [0.28, 0.4],
  triceratops: [0.76, 0.38],
  velociraptor: [0.52, 0.5],
  stegosaurus: [0.22, 0.64],
  brachiosaurus: [0.76, 0.66],
  pteranodon: [0.5, 0.78],
  ankylosaurus: [0.24, 0.9],
  parasaurolophus: [0.78, 0.92],
};
const WIDE: Record<DinoId, [number, number]> = {
  trex: [0.13, 0.52],
  triceratops: [0.33, 0.46],
  velociraptor: [0.5, 0.54],
  brachiosaurus: [0.68, 0.48],
  parasaurolophus: [0.88, 0.55],
  stegosaurus: [0.2, 0.9],
  ankylosaurus: [0.45, 0.92],
  pteranodon: [0.72, 0.9],
};

interface Props {
  width: number;
  height: number;
  found: DinoId[];
  stamps: DinoId[];
  /** Kaiten is walking to a dig site (the screen says what to do there) */
  onArrive: (d: DinoId, dug: boolean) => void;
  /** A fossil was dug out and came to life */
  onFound: (d: DinoId) => void;
  /** Tapped a dinosaur that's already out, with Kaiten beside it */
  onOpen: (d: DinoId) => void;
  /** Bumped to celebrate a new bone stamp on the dinosaur Kaiten is at */
  cheerKey: number;
  /** Something else is happening (a game opening, going home): no walking */
  active: boolean;
}

/**
 * Dinosaur Valley: ferns, a smoking volcano far away, and eight dig sites.
 * Tap a dirt mound: Kaiten walks there, and tapping the mound digs (three
 * taps). Out comes a fossil, which then comes to life. Dinosaurs that are
 * out stay in the valley, breathing and looking around; Pteranodon flies.
 */
export function DinoWorld({ width: W, height: H, found, stamps, onArrive, onFound, onOpen, cheerKey, active }: Props) {
  const spots = W > H * 1.1 ? WIDE : TALL;
  const u = Math.min(W, H * 0.62, 760);
  const pos = (d: DinoId) => ({ x: spots[d][0] * W, y: spots[d][1] * H });
  const dinoSize = (d: DinoId) => u * 0.25 * (d === 'pteranodon' ? 1.05 : Math.max(0.7, dinoById(d)!.size));
  const kaitenH = u * 0.2;
  const standAt = (d: DinoId) => {
    const p = pos(d);
    return { x: p.x - dinoSize(d) * 0.5 - kaitenH * ASPECT * 0.6, y: p.y - kaitenH };
  };
  const start = { x: W * 0.06, y: H * (W > H * 1.1 ? 0.62 : 0.5) - kaitenH };

  const kaiten = useRef(new Animated.ValueXY(start)).current;
  const kaitenAt = useRef(start);
  const hop = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const smoke = useRef(new Animated.Value(0)).current;
  const cheer = useRef(new Animated.Value(0)).current;
  const [at, setAt] = useState<DinoId | null>(null);
  const [walking, setWalking] = useState(false);
  /** Taps left on each mound */
  const [left, setLeft] = useState<Partial<Record<DinoId, number>>>({});
  /** Just dug: shows as a fossil for a moment before it comes to life */
  const [fossil, setFossil] = useState<DinoId | null>(null);
  const alive = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const [puffKey, setPuffKey] = useState(0);

  useEffect(() => {
    const loops = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ),
      Animated.loop(Animated.timing(smoke, { toValue: 1, duration: 4200, easing: Easing.linear, useNativeDriver: true })),
    ];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [breathe, smoke]);

  useEffect(() => {
    if (!cheerKey) return;
    cheer.setValue(0);
    Animated.timing(cheer, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [cheerKey, cheer]);

  // A new layout (rotation): Kaiten back beside his dinosaur
  useEffect(() => {
    if (!walking) {
      kaitenAt.current = at ? standAt(at) : start;
      kaiten.setValue(kaitenAt.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  const walkTo = (d: DinoId) => {
    const from = kaitenAt.current;
    const to = standAt(d);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const ms = Math.min(1800, 450 + dist * 2.4);
    const hops = Math.max(2, Math.round(ms / 300));
    setWalking(true);
    for (let k = 0; k < hops; k++) setTimeout(() => void playEffect('hop', 0.3), k * (ms / hops));
    Animated.parallel([
      Animated.timing(kaiten, { toValue: to, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(hop, { toValue: 1, duration: ms / hops / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: ms / hops / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]),
        { iterations: hops }
      ),
    ]).start(() => {
      kaitenAt.current = to;
      setWalking(false);
      setAt(d);
      onArrive(d, found.includes(d));
    });
  };

  const dig = (d: DinoId) => {
    const now = (left[d] ?? DIG_TAPS) - 1;
    setLeft((l) => ({ ...l, [d]: now }));
    setPuffKey((k) => k + 1);
    shake.setValue(0);
    Animated.timing(shake, { toValue: 1, duration: 260, useNativeDriver: true }).start();
    if (now > 0) {
      void playEffect('crackle', 0.55);
      return;
    }
    // Out comes the fossil... and then it comes to life
    void playEffect('chime', 0.6);
    setFossil(d);
    alive.setValue(0);
    setTimeout(() => {
      void playEffect(d === 'pteranodon' ? 'squawk' : 'rumble', 0.7);
      Animated.spring(alive, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }).start(() => {
        setFossil(null);
        onFound(d);
      });
    }, 1400);
  };

  const press = (d: DinoId) => {
    if (!active || walking || fossil) return;
    if (at !== d) {
      walkTo(d);
      return;
    }
    if (found.includes(d)) onOpen(d);
    else dig(d);
  };

  const order = useMemo(() => [...DINOS].sort((a, b) => pos(a.id).y - pos(b.id).y), [W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  const groundTop = H * (W > H * 1.1 ? 0.3 : 0.24);
  const herePos = at ? pos(at) : null;

  return (
    <View style={{ width: W, height: H }}>
      <Valley W={W} H={H} groundTop={groundTop} />
      {/* Smoke from the volcano */}
      {[0, 1, 2].map((i) => {
        const t = Animated.modulo(Animated.add(smoke, i / 3), 1);
        const r = u * 0.05;
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: W * 0.78 - r,
              top: groundTop - u * 0.27 - r,
              width: r * 2,
              height: r * 2,
              borderRadius: r,
              backgroundColor: '#B8B2AA',
              opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.75, 0] }),
              transform: [
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -u * 0.22] }) },
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, u * 0.06] }) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.8] }) },
              ],
            }}
          />
        );
      })}

      {order.map(({ id, name }) => {
        const p = pos(id);
        const out = found.includes(id);
        const dinoS = dinoSize(id);
        const mound = u * 0.2;
        const taps = left[id] ?? DIG_TAPS;
        const showFossil = fossil === id;
        const stamped = stamps.includes(id);
        const flies = id === 'pteranodon';
        const lift = flies && out ? u * 0.16 : 0;
        return (
          <Pressable
            key={id}
            onPress={() => press(id)}
            accessibilityRole="button"
            accessibilityLabel={out ? name : at === id ? 'Dig site. Tap to dig' : 'Dig site'}
            hitSlop={10}
            style={{ position: 'absolute', left: p.x - dinoS / 2, top: p.y - dinoS - lift, width: dinoS, height: dinoS + lift, alignItems: 'center' }}
          >
            {out && !showFossil ? (
              <Animated.View
                style={{
                  transform: [
                    { translateY: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, flies ? -u * 0.03 : -dinoS * 0.012] }) },
                    { scaleY: flies ? 1 : breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) },
                  ],
                }}
              >
                <DinoArt dino={id} size={dinoS} flip={p.x < W * 0.5} />
              </Animated.View>
            ) : showFossil ? (
              <View style={{ width: dinoS, height: dinoS }}>
                <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', alignItems: 'center' }]}>
                  <Pit size={mound * 1.3} />
                </View>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: alive.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
                  <DinoArt dino={id} size={dinoS} fossil />
                </Animated.View>
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    { opacity: alive, transform: [{ scale: alive.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] },
                  ]}
                >
                  <DinoArt dino={id} size={dinoS} flip={p.x < W * 0.5} />
                </Animated.View>
              </View>
            ) : (
              <View style={{ width: dinoS, height: dinoS, justifyContent: 'flex-end', alignItems: 'center' }}>
                <Animated.View
                  style={{
                    transform: [{ rotate: shake.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-6deg', '5deg', '-3deg', '0deg'] }) }],
                  }}
                >
                  <Mound size={mound} taps={taps} glow={at === id} />
                </Animated.View>
              </View>
            )}
            {stamped && out && (
              <View style={[styles.stamp, { width: u * 0.075, height: u * 0.075, borderRadius: u * 0.04, right: -u * 0.01, top: lift }]}>
                <Art emoji="🦴" size={u * 0.055} />
              </View>
            )}
            {out && (
              <View style={[styles.label, stamped && styles.labelStamped, { position: 'absolute', top: dinoS * (flies ? 0.82 : 1) + 2 }]}>
                <Text style={[styles.labelText, { fontSize: Math.max(11, u * 0.032) }]} numberOfLines={1}>
                  {name}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}

      {/* Dirt flying up from a dig */}
      {at && puffKey > 0 && !found.includes(at) && <DirtPuff key={puffKey} x={pos(at).x} y={pos(at).y - u * 0.08} size={u * 0.05} />}

      {/* A burst of bones over the dinosaur that just got its stamp */}
      {herePos && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: herePos.x - u * 0.1,
            top: herePos.y - u * 0.3,
            opacity: cheer.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: cheer.interpolate({ inputRange: [0, 1], outputRange: [0, -u * 0.2] }) },
              { scale: cheer.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.4] }) },
            ],
          }}
        >
          <Art emoji="🦴" size={u * 0.2} />
        </Animated.View>
      )}

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: [...kaiten.getTranslateTransform(), { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -kaitenH * 0.12] }) }],
        }}
      >
        <Image source={CUTOUT} style={{ width: kaitenH * ASPECT, height: kaitenH }} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}

/** The valley itself: sky, a volcano far away, hills, ferns, a pond and a winding path */
function Valley({ W, H, groundTop }: { W: number; H: number; groundTop: number }) {
  const u = Math.min(W, H * 0.62, 760);
  const vx = W * 0.78;
  const vy = groundTop;
  const vw = u * 0.42;
  const vh = u * 0.26;
  const fern = (x: number, y: number, k: number, key: string) => (
    <G key={key} transform={`translate(${x} ${y}) scale(${k})`}>
      {[-60, -30, 0, 30, 60].map((a) => (
        <Path key={a} d="M0 0 Q-6 -22 0 -42 Q6 -22 0 0 Z" fill={a % 60 === 0 ? '#3E8E47' : '#5DBB63'} stroke={INK} strokeWidth={1.5} transform={`rotate(${a})`} />
      ))}
    </G>
  );
  const cycad = (x: number, y: number, k: number, key: string) => (
    <G key={key} transform={`translate(${x} ${y}) scale(${k})`}>
      <Rect x={-5} y={-40} width={10} height={40} rx={3} fill="#8B5A2B" {...st} />
      <Path d="M-4 -34 H4 M-4 -24 H4 M-4 -14 H4" stroke="#6B4423" strokeWidth={2} />
      {[-150, -110, -70, -30].map((a) => (
        <Path key={a} d="M0 0 Q14 -8 30 2 Q14 2 0 0 Z" fill="#4FA65A" stroke={INK} strokeWidth={1.5} transform={`translate(0 -40) rotate(${a + 90})`} />
      ))}
    </G>
  );
  const wide = W > H * 1.1;
  return (
    <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="valleySky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFD9A8" />
          <Stop offset="1" stopColor="#FFF1D6" />
        </LinearGradient>
        <LinearGradient id="valleyGround" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#A9C96A" />
          <Stop offset="1" stopColor="#7FAE52" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={W} height={H} fill="url(#valleySky)" />
      <Circle cx={W * 0.16} cy={groundTop * 0.42} r={u * 0.07} fill="#FFE27A" />
      {/* The volcano, far away */}
      <Path
        d={`M${vx - vw / 2} ${vy} L${vx - vw * 0.12} ${vy - vh} H${vx + vw * 0.12} L${vx + vw / 2} ${vy} Z`}
        fill="#A0705A"
        stroke={INK}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <Path d={`M${vx - vw * 0.12} ${vy - vh} H${vx + vw * 0.12} L${vx + vw * 0.06} ${vy - vh * 0.7} L${vx} ${vy - vh * 0.82} L${vx - vw * 0.07} ${vy - vh * 0.62} Z`} fill="#F08A3C" />
      {/* Far hills */}
      <Path d={`M0 ${groundTop + 10} Q${W * 0.2} ${groundTop - u * 0.1} ${W * 0.42} ${groundTop + 4} Q${W * 0.6} ${groundTop - u * 0.06} ${W} ${groundTop + 8} V${H} H0 Z`} fill="#8DBA5E" />
      <Rect x={0} y={groundTop + 6} width={W} height={H} fill="url(#valleyGround)" />
      {/* A pond */}
      <Ellipse cx={wide ? W * 0.92 : W * 0.5} cy={wide ? H * 0.76 : H * 0.62} rx={u * 0.12} ry={u * 0.045} fill="#6FC3E6" stroke={INK} strokeWidth={2} />
      {/* A winding dirt path through the valley */}
      <Path
        d={wide ? `M0 ${H * 0.66} C${W * 0.3} ${H * 0.6} ${W * 0.4} ${H * 0.74} ${W * 0.6} ${H * 0.68} S${W * 0.9} ${H * 0.7} ${W} ${H * 0.66}` : `M0 ${H * 0.52} C${W * 0.4} ${H * 0.5} ${W * 0.6} ${H * 0.6} ${W * 0.5} ${H * 0.72} S${W * 0.3} ${H * 0.88} ${W * 0.5} ${H}`}
        stroke="#D8B98A"
        strokeWidth={u * 0.05}
        fill="none"
        strokeLinecap="round"
        opacity={0.8}
      />
      {cycad(W * 0.05, groundTop + u * 0.06, u / 260, 'c1')}
      {cycad(W * 0.95, wide ? H * 0.36 : H * 0.5, u / 300, 'c2')}
      {fern(W * 0.06, H * 0.98, u / 220, 'f1')}
      {fern(W * 0.97, H * 0.99, u / 240, 'f2')}
      {fern(W * 0.55, groundTop + u * 0.05, u / 380, 'f3')}
      {fern(wide ? W * 0.6 : W * 0.04, wide ? H * 0.72 : H * 0.74, u / 340, 'f4')}
    </Svg>
  );
}

/** A dirt mound with a bone poking out: it gets smaller with every dig */
function Mound({ size, taps, glow }: { size: number; taps: number; glow: boolean }) {
  const k = 0.55 + (0.45 * taps) / DIG_TAPS;
  return (
    <Svg width={size} height={size * 0.7} viewBox="0 0 100 70">
      {glow && <Ellipse cx={50} cy={58} rx={48} ry={11} fill="#FFE27A" opacity={0.8} />}
      <G transform={`translate(50 64) scale(${k}) translate(-50 -64)`}>
        <G transform="rotate(-28 60 22)">
          <Path d="M50 18 H70" stroke={INK} strokeWidth={10} strokeLinecap="round" />
          <Path d="M50 18 H70" stroke="#F4EAD3" strokeWidth={5.5} strokeLinecap="round" />
          <Circle cx={71} cy={14.5} r={4.5} fill="#F4EAD3" stroke={INK} strokeWidth={2} />
          <Circle cx={71} cy={21.5} r={4.5} fill="#F4EAD3" stroke={INK} strokeWidth={2} />
        </G>
        <Path d="M6 64 C10 40 28 26 50 26 C72 26 90 40 94 64 Z" fill="#9B6A3C" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M22 46 Q34 36 48 34" stroke="#B98552" strokeWidth={4} fill="none" strokeLinecap="round" />
        <Circle cx={34} cy={54} r={3.5} fill="#7A4E28" />
        <Circle cx={62} cy={46} r={3} fill="#7A4E28" />
        <Ellipse cx={74} cy={58} rx={5} ry={3.4} fill="#B0B6BE" stroke={INK} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

function Pit({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.3} viewBox="0 0 100 30">
      <Ellipse cx={50} cy={16} rx={48} ry={12} fill="#7A4E28" stroke={INK} strokeWidth={2.5} />
      <Ellipse cx={50} cy={18} rx={38} ry={8} fill="#5A3A1E" />
    </Svg>
  );
}

/** Bits of dirt flying up and falling back */
function DirtPuff({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <>
      {[-1.4, -0.6, 0.3, 1.2, 1.8].map((dx, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: x - size / 2,
            top: y,
            width: size * (0.5 + (i % 3) * 0.25),
            height: size * (0.5 + (i % 3) * 0.25),
            borderRadius: size,
            backgroundColor: i % 2 ? '#9B6A3C' : '#7A4E28',
            opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx * size * 2] }) },
              { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -size * (2.5 + (i % 2)), -size * 0.5] }) },
            ],
          }}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(74,46,23,0.8)',
  },
  labelStamped: { backgroundColor: 'rgba(180,83,9,0.95)' },
  stamp: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF1D6',
    borderWidth: 2,
    borderColor: '#B45309',
  },
  labelText: { color: '#FFFFFF', fontWeight: '900' },
});
