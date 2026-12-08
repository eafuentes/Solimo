import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { BoatArt } from './meadow/PondZone';
import { playEffect } from '@/lib/sfx';
import { say } from '@/lib/speech';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;
/** The whole trip, start to finish */
export const VOYAGE_MS = 3600;

/**
 * The trip across the sea, between home and Palm Island: Kaiten stands in his
 * sailboat, the waves rush past, a dolphin jumps alongside, seagulls fly
 * over, and the next island slides into view. About three and a half seconds,
 * then onDone (the screen changes underneath while the sea fades out).
 */
export function SeaVoyage({ to, onDone }: { to: 'palm' | 'home'; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const travel = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const waves = useRef(new Animated.Value(0)).current;
  const dolphin = useRef(new Animated.Value(0)).current;
  const birds = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void playEffect('waves', 0.6);
    void say(to === 'palm' ? 'Off to Palm Island! Hold on tight!' : 'Back home we go!', 'praise');
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: -1, duration: 520, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const waveLoop = Animated.loop(Animated.timing(waves, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    bobLoop.start();
    waveLoop.start();
    Animated.timing(fade, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    Animated.timing(travel, { toValue: 1, duration: VOYAGE_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    Animated.timing(birds, { toValue: 1, duration: VOYAGE_MS, easing: Easing.linear, useNativeDriver: true }).start();
    const jump = setTimeout(() => {
      void playEffect('splash', 0.5);
      Animated.timing(dolphin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }).start(() => {
        void playEffect('splash', 0.4);
      });
    }, 900);
    const end = setTimeout(onDone, VOYAGE_MS);
    return () => {
      bobLoop.stop();
      waveLoop.stop();
      clearTimeout(jump);
      clearTimeout(end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const horizon = H * 0.42;
  const u = Math.min(W, H);
  const boatW = Math.min(u * 0.5, 320);
  const boatH = boatW * (100 / 120);
  const kaitenH = boatH * 0.95;
  const kaitenW = kaitenH * ASPECT;
  const boatX = W * 0.3 - boatW / 2;
  const boatY = H * 0.66 - boatH * 0.8;
  const isleW = Math.min(W * 0.55, u * 0.9);
  const isleH = isleW * 0.5;
  const rows = Array.from({ length: 7 }, (_, i) => i);
  const waveStep = 60;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      {/* Sky and sea */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="voySky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7DD3FC" />
            <Stop offset="1" stopColor="#E0F7FF" />
          </LinearGradient>
          <LinearGradient id="voySea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#38BDF8" />
            <Stop offset="1" stopColor="#1D6FB8" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={horizon} fill="url(#voySky)" />
        <Circle cx={W * 0.82} cy={horizon * 0.3} r={u * 0.07} fill="#FFE066" />
        <Rect x={0} y={horizon} width={W} height={H - horizon} fill="url(#voySea)" />
      </Svg>

      {/* Clouds drift by */}
      {[0.15, 0.55, 0.9].map((y, i) => (
        <Animated.View
          key={`c${i}`}
          style={[
            styles.abs,
            {
              top: horizon * (0.12 + i * 0.22),
              left: W * (0.2 + i * 0.35),
              transform: [{ translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, -W * (0.25 + y * 0.2)] }) }],
            },
          ]}
        >
          <Svg width={u * 0.3} height={u * 0.12} viewBox="0 0 120 48">
            <Ellipse cx={40} cy={30} rx={30} ry={16} fill="#FFFFFF" />
            <Ellipse cx={70} cy={22} rx={30} ry={20} fill="#FFFFFF" />
            <Ellipse cx={95} cy={32} rx={22} ry={13} fill="#FFFFFF" />
          </Svg>
        </Animated.View>
      ))}

      {/* The next island slides in from the right */}
      <Animated.View
        style={[
          styles.abs,
          {
            left: W,
            top: horizon - isleH * 0.82,
            transform: [{ translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, -W * 0.62] }) }],
          },
        ]}
      >
        {to === 'palm' ? <PalmIsle w={isleW} h={isleH} /> : <HomeIsle w={isleW} h={isleH} />}
      </Animated.View>

      {/* Waves rush past (the boat is moving) */}
      {rows.map((i) => {
        const y = horizon + 10 + i * ((H - horizon) / rows.length);
        const speed = 1 + i * 0.25;
        return (
          <Animated.View
            key={`w${i}`}
            style={[
              styles.abs,
              {
                top: y,
                left: -waveStep * 2,
                opacity: 0.35 + i * 0.06,
                transform: [{ translateX: waves.interpolate({ inputRange: [0, 1], outputRange: [i % 2 ? -waveStep * 0.5 : 0, -waveStep * speed + (i % 2 ? -waveStep * 0.5 : 0)] }) }],
              },
            ]}
          >
            <Svg width={W + waveStep * 4} height={14}>
              <Path
                d={`M0 10 ${Array.from({ length: Math.ceil((W + waveStep * 4) / 30) }, () => 'q 7.5 -9 15 0 t 15 0').join(' ')}`}
                stroke="#FFFFFF"
                strokeWidth={3}
                fill="none"
              />
            </Svg>
          </Animated.View>
        );
      })}

      {/* Seagulls */}
      {[0, 1].map((i) => (
        <Animated.Text
          key={`g${i}`}
          style={[
            styles.abs,
            {
              fontSize: u * 0.05,
              top: horizon * (0.35 + i * 0.2),
              left: W * (0.9 + i * 0.12),
              transform: [
                { translateX: birds.interpolate({ inputRange: [0, 1], outputRange: [0, -W * 1.1] }) },
                { translateY: waves.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, 0] }) },
                { scaleX: -1 },
              ],
            },
          ]}
        >
          🕊️
        </Animated.Text>
      ))}

      {/* A dolphin jumps alongside */}
      <Animated.Text
        style={[
          styles.abs,
          {
            fontSize: u * 0.11,
            left: W * 0.55,
            top: H * 0.66,
            opacity: dolphin.interpolate({ inputRange: [0, 0.05, 0.95, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: dolphin.interpolate({ inputRange: [0, 1], outputRange: [0, W * 0.3] }) },
              { translateY: dolphin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -H * 0.16, 0] }) },
              { rotate: dolphin.interpolate({ inputRange: [0, 1], outputRange: ['-35deg', '45deg'] }) },
              { scaleX: -1 },
            ],
          },
        ]}
      >
        🐬
      </Animated.Text>

      {/* Kaiten in his boat */}
      <Animated.View
        style={[
          styles.abs,
          {
            left: boatX,
            top: boatY,
            width: boatW,
            height: boatH,
            transformOrigin: 'center bottom',
            transform: [
              { translateX: travel.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-W * 0.08, 0, W * 0.06] }) },
              { translateY: bob.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] }) },
              { rotate: bob.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] }) },
            ],
          },
        ]}
      >
        <BoatArt width={boatW} height={boatH} />
        <Image
          source={CUTOUT}
          style={{ position: 'absolute', width: kaitenW, height: kaitenH, left: boatW * 0.62, top: boatH * 0.74 - kaitenH }}
          resizeMode="contain"
        />
        {/* The hull again, over his legs: he stands inside the boat */}
        <Svg width={boatW} height={boatH} viewBox="0 0 120 100" style={StyleSheet.absoluteFill}>
          <Path d="M8 70 H112 L98 94 H22 Z" fill="#E85D4A" stroke="#9B2C1F" strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={40} cy={81} r={4} fill="#FFFFFF" />
          <Circle cx={60} cy={81} r={4} fill="#FFFFFF" />
          <Circle cx={80} cy={81} r={4} fill="#FFFFFF" />
        </Svg>
        {/* Spray at the front */}
        <Animated.Text
          style={[
            styles.abs,
            {
              fontSize: boatW * 0.16,
              left: boatW * 0.86,
              top: boatH * 0.72,
              opacity: waves.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 1, 0.3] }),
            },
          ]}
        >
          💦
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

/** Palm Island on the horizon: a sandy hump, palms and a smoking volcano */
function PalmIsle({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} viewBox="0 0 200 100">
      <Path d="M70 70 L105 18 L118 18 L150 70 Z" fill="#8B5E3C" stroke="#5E3A1E" strokeWidth={2} />
      <Path d="M105 18 Q111 10 118 18 L114 26 Q111 22 108 26 Z" fill="#FF7A2F" />
      <Circle cx={112} cy={8} r={6} fill="#E5E7EB" />
      <Circle cx={120} cy={2} r={5} fill="#F3F4F6" />
      <Path d="M10 96 Q40 56 100 60 Q160 56 192 96 Z" fill="#F6DFA4" stroke="#D9B66A" strokeWidth={2} />
      <Path d="M30 90 Q60 66 100 70 Q140 66 170 90 Z" fill="#5DB35C" />
      <Path d="M46 76 Q44 56 52 40" stroke="#8B5A2B" strokeWidth={4} fill="none" />
      <Path d="M52 40 Q36 34 28 44 M52 40 Q66 30 74 42 M52 40 Q50 26 40 22 M52 40 Q62 24 70 24" stroke="#2E9E4A" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M160 78 Q162 60 154 46" stroke="#8B5A2B" strokeWidth={4} fill="none" />
      <Path d="M154 46 Q140 40 134 50 M154 46 Q168 36 176 46 M154 46 Q150 32 142 30" stroke="#2E9E4A" strokeWidth={5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** Home on the horizon: the green meadow with the tent and a tree */
function HomeIsle({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} viewBox="0 0 200 100">
      <Path d="M6 96 Q40 40 100 44 Q160 40 194 96 Z" fill="#7CC46F" stroke="#4E9F4C" strokeWidth={2} />
      <Path d="M70 70 L90 40 L110 70 Z" fill="#FF8C42" stroke="#B45309" strokeWidth={2} />
      <Rect x={136} y={46} width={6} height={22} fill="#8B5A2B" />
      <Circle cx={139} cy={40} r={16} fill="#4E9F4C" />
      <Circle cx={48} cy={64} r={8} fill="#FF8FB1" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, elevation: 100 },
  abs: { position: 'absolute' },
});
