import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { playEffect } from '@/lib/sfx';
import { shake } from '../meadow/parts';
import { BoatArt } from '../meadow/PondZone';

/**
 * Palm Island's scenery. Everything answers a touch: palms drop coconuts,
 * the volcano rumbles and spits sparks, crabs scuttle, parrots fly a loop.
 * Memoized, so Kaiten walking around doesn't redraw the island.
 */

type BurstFn = (x: number, y: number, e: string[]) => void;

/** A palm tree that sways; tap it and a coconut drops with a bonk */
function PalmTreeImpl({ x, y, size, lean = 1, onBurst }: { x: number; y: number; size: number; lean?: 1 | -1; onBurst: BurstFn }) {
  const sway = useRef(new Animated.Value(0)).current;
  const shakeV = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(0)).current;
  const [nut, setNut] = useState(0);
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [sway]);
  const w = size;
  const h = size * 1.5;
  const onPress = () => {
    shake(shakeV).start();
    void playEffect('whoosh', 0.3);
    setNut((n) => n + 1);
    drop.setValue(0);
    Animated.timing(drop, { toValue: 1, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      void playEffect('bonk', 0.5);
      onBurst(x + lean * w * 0.12, y - 4, ['🥥', '✨']);
    });
  };
  return (
    <Pressable onPress={onPress} accessibilityLabel="Palm tree" style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}>
      <Animated.View
        style={{
          transformOrigin: 'center bottom',
          transform: [
            { rotate: Animated.add(sway.interpolate({ inputRange: [-1, 1], outputRange: [-2, 2] }), shakeV.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] })).interpolate({ inputRange: [-10, 10], outputRange: ['-10deg', '10deg'] }) },
          ],
        }}
      >
        <Svg width={w} height={h} viewBox="0 0 100 150">
          <Ellipse cx={50} cy={146} rx={26} ry={4} fill="#000" opacity={0.15} />
          <Path d={lean > 0 ? 'M46 146 Q40 100 56 40' : 'M54 146 Q60 100 44 40'} stroke="#9A6A3A" strokeWidth={11} fill="none" strokeLinecap="round" />
          <Path d={lean > 0 ? 'M46 146 Q40 100 56 40' : 'M54 146 Q60 100 44 40'} stroke="#7A4E25" strokeWidth={11} strokeDasharray="3 9" fill="none" />
          {(() => {
            const cx = lean > 0 ? 56 : 44;
            return (
              <>
                <Path d={`M${cx} 40 Q${cx - 26} 26 ${cx - 44} 48`} stroke="#2E9E4A" strokeWidth={10} fill="none" strokeLinecap="round" />
                <Path d={`M${cx} 40 Q${cx + 26} 24 ${cx + 44} 46`} stroke="#2E9E4A" strokeWidth={10} fill="none" strokeLinecap="round" />
                <Path d={`M${cx} 40 Q${cx - 14} 12 ${cx - 36} 12`} stroke="#3DBA5A" strokeWidth={9} fill="none" strokeLinecap="round" />
                <Path d={`M${cx} 40 Q${cx + 16} 10 ${cx + 38} 14`} stroke="#3DBA5A" strokeWidth={9} fill="none" strokeLinecap="round" />
                <Path d={`M${cx} 40 Q${cx + 2} 16 ${cx - 4} 4`} stroke="#48C766" strokeWidth={8} fill="none" strokeLinecap="round" />
                <Circle cx={cx - 5} cy={46} r={6} fill="#6B4226" />
                <Circle cx={cx + 5} cy={47} r={6} fill="#5A361E" />
              </>
            );
          })()}
        </Svg>
      </Animated.View>
      {nut > 0 && (
        <Animated.Text
          key={nut}
          pointerEvents="none"
          style={[
            styles.abs,
            {
              fontSize: w * 0.2,
              left: w * 0.5 + lean * w * 0.02 - w * 0.1,
              top: h * 0.28,
              opacity: drop.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }),
              transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, h * 0.64] }) }],
            },
          ]}
        >
          🥥
        </Animated.Text>
      )}
    </Pressable>
  );
}

/** The volcano: puffs smoke all the time; tap it and it rumbles and spits sparks */
function VolcanoImpl({ x, y, size, onBurst }: { x: number; y: number; size: number; onBurst: BurstFn }) {
  const puffs = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const quake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops = puffs.map((p, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 900),
          Animated.timing(p, { toValue: 1, duration: 2700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(p, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [puffs]);
  const w = size;
  const h = size * 0.75;
  const onPress = () => {
    void playEffect('rumble', 0.7);
    Animated.sequence([
      shake(quake),
      shake(quake),
    ]).start();
    setTimeout(() => onBurst(x, y - h * 0.95, ['🔥', '✨', '🌋', '✨', '🔥']), 700);
  };
  return (
    <Pressable onPress={onPress} accessibilityLabel="Volcano" style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}>
      {puffs.map((p, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={[
            styles.abs,
            styles.puff,
            {
              width: w * 0.16,
              height: w * 0.16,
              borderRadius: w,
              left: w * 0.5 - w * 0.08,
              top: -w * 0.04,
              opacity: p.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.85, 0] }),
              transform: [
                { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, -w * 0.35] }) },
                { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, (i - 1) * w * 0.08 + w * 0.05] }) },
                { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.8] }) },
              ],
            },
          ]}
        />
      ))}
      <Animated.View style={{ transform: [{ translateX: quake.interpolate({ inputRange: [-1, 1], outputRange: [-4, 4] }) }] }}>
        <Svg width={w} height={h} viewBox="0 0 200 150">
          <Defs>
            <LinearGradient id="volc" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#9C6B4A" />
              <Stop offset="1" stopColor="#6E4A33" />
            </LinearGradient>
          </Defs>
          <Path d="M8 150 L80 18 Q100 8 120 18 L192 150 Z" fill="url(#volc)" stroke="#4A2F1E" strokeWidth={3} strokeLinejoin="round" />
          <Path d="M80 18 Q100 8 120 18 L112 32 Q100 26 88 32 Z" fill="#FF6B2C" />
          {/* Lava trickles */}
          <Path d="M92 30 Q86 60 94 80 Q98 92 92 104" stroke="#FF8A3D" strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d="M110 30 Q118 54 112 70" stroke="#FFA24D" strokeWidth={5} fill="none" strokeLinecap="round" />
          {/* Green foot */}
          <Path d="M8 150 Q30 118 60 122 Q100 110 140 122 Q170 118 192 150 Z" fill="#3E9A4F" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** A crab scuttling sideways along the sand; tap it and it dashes off */
function CrabImpl({ x, y, range, size, seed, onBurst }: { x: number; y: number; range: number; size: number; seed: number; onBurst: BurstFn }) {
  const t = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 2600 + seed * 500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.delay(700),
        Animated.timing(t, { toValue: 0, duration: 2600 + seed * 500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.delay(900),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, seed]);
  const onPress = () => {
    void playEffect('pop', 0.5);
    onBurst(x, y - size, ['💦', '🦀']);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 140, useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 3, useNativeDriver: true }),
    ]).start();
  };
  return (
    <Animated.View
      style={[
        styles.abs,
        {
          left: x - size / 2,
          top: y - size,
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-range / 2, range / 2] }) },
            { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.5] }) },
          ],
        },
      ]}
    >
      <Pressable onPress={onPress} hitSlop={10} accessibilityLabel="Crab">
        <Text style={{ fontSize: size }}>🦀</Text>
      </Pressable>
    </Animated.View>
  );
}

/** A parrot on a perch; tap it and it squawks and flies a loop */
function ParrotImpl({ x, y, size, onBurst }: { x: number; y: number; size: number; onBurst: BurstFn }) {
  const fly = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 700, useNativeDriver: true }),
        Animated.delay(1600),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);
  const onPress = () => {
    void playEffect('squawk', 0.6);
    onBurst(x, y - size, ['🪶', '❤️']);
    fly.setValue(0);
    Animated.timing(fly, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
  };
  const R = size * 1.8;
  return (
    <Animated.View
      style={[
        styles.abs,
        {
          left: x - size / 2,
          top: y - size,
          zIndex: 30,
          transform: [
            { translateX: fly.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, R, 0, -R, 0] }) },
            { translateY: fly.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -R, -R * 2, -R, 0] }) },
            { rotate: bob.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-12deg'] }) },
          ],
        },
      ]}
    >
      <Pressable onPress={onPress} hitSlop={10} accessibilityLabel="Parrot">
        <Text style={{ fontSize: size }}>🦜</Text>
      </Pressable>
    </Animated.View>
  );
}

/** A waterfall down a rock into a little pool; tap for a splash */
function WaterfallImpl({ x, y, size, onBurst }: { x: number; y: number; size: number; onBurst: BurstFn }) {
  const flow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(flow, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [flow]);
  const w = size;
  const h = size * 1.1;
  const fallW = w * 0.26;
  const fallTop = h * 0.12;
  const fallH = h * 0.62;
  return (
    <Pressable
      onPress={() => {
        void playEffect('splash', 0.6);
        onBurst(x, y - h * 0.15, ['💦', '💧', '💦']);
      }}
      accessibilityLabel="Waterfall"
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      <Svg width={w} height={h} viewBox="0 0 100 110" style={StyleSheet.absoluteFill}>
        <Path d="M4 96 L14 18 Q30 2 50 8 Q72 2 86 18 L96 96 Z" fill="#8D8F99" stroke="#5B5E6A" strokeWidth={3} strokeLinejoin="round" />
        <Path d="M20 30 Q30 22 40 28 M64 40 Q74 34 82 42" stroke="#6E717C" strokeWidth={3} fill="none" />
        <Path d="M14 24 Q30 10 50 14 Q72 10 86 24 Q70 18 50 20 Q30 18 14 24 Z" fill="#4E9F4C" />
        <Ellipse cx={50} cy={96} rx={42} ry={11} fill="#5EC8F2" stroke="#2F8FD8" strokeWidth={2} />
      </Svg>
      <View style={[styles.abs, { left: w / 2 - fallW / 2, top: fallTop, width: fallW, height: fallH, overflow: 'hidden', backgroundColor: '#7FD6F7' }]}>
        {[0, 1, 2].map((k) => (
          <Animated.View
            key={k}
            style={[
              styles.abs,
              {
                left: fallW * (0.15 + k * 0.3),
                top: -fallH,
                width: fallW * 0.12,
                height: fallH,
                borderRadius: 4,
                backgroundColor: 'rgba(255,255,255,0.8)',
                transform: [{ translateY: flow.interpolate({ inputRange: [0, 1], outputRange: [k * fallH * 0.3, fallH * 2 + k * fallH * 0.3] }) }],
              },
            ]}
          />
        ))}
      </View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: w / 2 - fallW * 0.8,
            top: fallTop + fallH - h * 0.04,
            width: fallW * 1.6,
            height: h * 0.08,
            borderRadius: w,
            backgroundColor: 'rgba(255,255,255,0.85)',
            transform: [{ scaleX: flow.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.85, 1.1, 0.85] }) }],
          },
        ]}
      />
    </Pressable>
  );
}

/** A shell or starfish on the sand that sparkles when tapped */
function ShellImpl({ x, y, size, emoji, onBurst }: { x: number; y: number; size: number; emoji: string; onBurst: BurstFn }) {
  const spin = useRef(new Animated.Value(0)).current;
  return (
    <Pressable
      onPress={() => {
        void playEffect('chime', 0.35);
        shake(spin).start();
        onBurst(x, y - size, ['✨', '⭐']);
      }}
      hitSlop={10}
      accessibilityLabel="Shell"
      style={[styles.abs, { left: x - size / 2, top: y - size }]}
    >
      <Animated.Text style={{ fontSize: size, transform: [{ rotate: spin.interpolate({ inputRange: [-1, 1], outputRange: ['-20deg', '20deg'] }) }] }}>
        {emoji}
      </Animated.Text>
    </Pressable>
  );
}

/**
 * The sea along the left edge, the dock and the boat home. Tap the boat (or
 * the dock) to sail back.
 */
function ShoreAndDockImpl({ seaW, height, dockY, size, onBoat }: { seaW: number; height: number; dockY: number; size: number; onBoat: () => void }) {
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
  const dockLen = size * 1.6;
  const boatW = size * 1.5;
  const rows = Array.from({ length: Math.ceil(height / 70) }, (_, i) => i);
  // The boat sits in the sea, the dock runs from it onto the sand
  const boatLeft = Math.max(4, seaW - boatW - dockLen * 0.55);
  return (
    <>
      <View pointerEvents="none" style={[styles.abs, { left: 0, top: 0, width: seaW + 40, height }]}>
        <Svg width={seaW + 40} height={height}>
          <Defs>
            <LinearGradient id="palmSea" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#1E88D8" />
              <Stop offset="1" stopColor="#4FD1F0" />
            </LinearGradient>
          </Defs>
          <Path d={`M0 0 H${seaW + 14} Q${seaW + 34} ${height * 0.25} ${seaW + 18} ${height * 0.5} T${seaW + 22} ${height} H0 Z`} fill="#FFFFFF" opacity={0.85} />
          <Path d={`M0 0 H${seaW} Q${seaW + 20} ${height * 0.25} ${seaW + 4} ${height * 0.5} T${seaW + 8} ${height} H0 Z`} fill="url(#palmSea)" />
        </Svg>
        {rows.map((i) => (
          <Animated.View
            key={i}
            style={[
              styles.abs,
              {
                left: 6 + (i % 2) * 18,
                top: i * 70 + 24,
                opacity: 0.5,
                transform: [{ translateX: wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 ? -8 : 8, 0] }) }],
              },
            ]}
          >
            <Svg width={seaW - 20} height={12}>
              <Path d={`M0 8 ${Array.from({ length: Math.ceil(seaW / 24) }, () => 'q 6 -8 12 0 t 12 0').join(' ')}`} stroke="#FFFFFF" strokeWidth={2.5} fill="none" />
            </Svg>
          </Animated.View>
        ))}
      </View>

      <Pressable
        onPress={onBoat}
        accessibilityRole="button"
        accessibilityLabel="Boat. Sail home"
        style={[styles.abs, { left: boatLeft, top: dockY - size * 0.9, width: boatW + dockLen, height: size * 1.4 }]}
      >
        <Svg width={dockLen} height={size * 0.6} style={{ position: 'absolute', left: boatW * 0.55, top: size * 0.7 }}>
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
            left: 0,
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
        <View style={[styles.boatSign, { left: boatW * 0.05, top: -size * 0.32, paddingHorizontal: size * 0.12, borderRadius: size * 0.12 }]}>
          <Text style={{ fontSize: size * 0.26, fontWeight: '900', color: '#FFFFFF' }}>🏡 Home</Text>
        </View>
      </Pressable>
    </>
  );
}

/** A signpost to the island map */
function MapSignImpl({ x, y, size, onPress }: { x: number; y: number; size: number; onPress: () => void }) {
  const wob = useRef(new Animated.Value(0)).current;
  return (
    <Pressable
      onPress={() => {
        shake(wob).start();
        void playEffect('tap', 0.5);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel="Island map"
      style={[styles.abs, { left: x - size, top: y - size * 1.5, width: size * 2, alignItems: 'center' }]}
    >
      <Animated.View style={{ alignItems: 'center', transformOrigin: 'center bottom', transform: [{ rotate: wob.interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] }) }] }}>
        <View style={[styles.signBoard, { paddingHorizontal: size * 0.2, paddingVertical: size * 0.08, borderRadius: size * 0.18 }]}>
          <Text style={{ fontSize: size * 0.42 }}>🗺️</Text>
          <Text style={[styles.signText, { fontSize: size * 0.22 }]}>Map</Text>
        </View>
        <View style={{ width: size * 0.12, height: size * 0.5, backgroundColor: '#7A4A1E' }} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  puff: { backgroundColor: '#E5E7EB' },
  boatSign: { position: 'absolute', backgroundColor: '#C98A4B', borderWidth: 2, borderColor: '#7A4A1E', paddingVertical: 2 },
  signBoard: { backgroundColor: '#C98A4B', borderWidth: 3, borderColor: '#7A4A1E', alignItems: 'center' },
  signText: { color: '#FFFFFF', fontWeight: '900' },
});

export const PalmTree = React.memo(PalmTreeImpl);
export const Volcano = React.memo(VolcanoImpl);
export const Crab = React.memo(CrabImpl);
export const Parrot = React.memo(ParrotImpl);
export const Waterfall = React.memo(WaterfallImpl);
export const Shell = React.memo(ShellImpl);
export const ShoreAndDock = React.memo(ShoreAndDockImpl);
export const MapSign = React.memo(MapSignImpl);
