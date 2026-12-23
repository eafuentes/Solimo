import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { Text } from '@/components/Text';
import type { Build, BuildId } from '@/lib/camp';
import { playEffect } from '@/lib/sfx';
import { say } from '@/lib/speech';

/** Hammer taps a piece needs */
const KNOCKS = 3;
import { Glow, shake } from './parts';
import { Art } from '@/components/art/StickerArt';

/**
 * Kaiten's Camp, on the left of the meadow: a tent, a campfire, and the
 * build sites where chest pieces become a treehouse, a castle and a rocket.
 */

const VB_W = 200;
const VB_H = 220;

/** How one piece of a build looks. Ghost: the blueprint outline of a piece not built yet */
function Piece({ build, i, ghost }: { build: BuildId; i: number; ghost?: boolean }) {
  const f = (c: string) => (ghost ? 'rgba(255,255,255,0.16)' : c);
  const line = ghost ? '#FFFFFF' : build === 'castle' ? '#5B6573' : build === 'rocket' ? '#475569' : '#5E3510';
  const st = { stroke: line, strokeWidth: ghost ? 2.5 : 3, strokeDasharray: ghost ? '6 6' : undefined, strokeLinejoin: 'round' as const };
  if (build === 'treehouse') {
    switch (i) {
      case 0:
        return (
          <G>
            <Line x1={58} y1={132} x2={92} y2={168} {...st} strokeWidth={ghost ? 2.5 : 7} stroke={ghost ? '#FFFFFF' : '#8B5A2B'} />
            <Line x1={142} y1={132} x2={108} y2={168} {...st} strokeWidth={ghost ? 2.5 : 7} stroke={ghost ? '#FFFFFF' : '#8B5A2B'} />
            <Rect x={28} y={118} width={144} height={15} rx={3} fill={f('#B7742F')} {...st} />
            {!ghost && <Path d="M52 118 V133 M76 118 V133 M100 118 V133 M124 118 V133 M148 118 V133" stroke="#8B5A2B" strokeWidth={2} />}
          </G>
        );
      case 1:
        return (
          <G>
            <Rect x={46} y={70} width={108} height={50} fill={f('#D9954A')} {...st} />
            <Rect x={60} y={82} width={28} height={22} rx={3} fill={f('#9BE3FF')} {...st} />
            {!ghost && <Path d="M74 82 V104 M60 93 H88" stroke="#5E3510" strokeWidth={2.5} />}
            <Rect x={110} y={86} width={26} height={34} rx={5} fill={f('#8B5A2B')} {...st} />
            {!ghost && <Circle cx={130} cy={104} r={2.5} fill="#FFD34D" />}
          </G>
        );
      case 2:
        return (
          <G>
            <Path d="M36 74 L100 26 L164 74 Z" fill={f('#E85D4A')} {...st} />
            {!ghost && <Path d="M56 66 L100 34 L144 66" stroke="#FF8A7A" strokeWidth={4} fill="none" strokeLinecap="round" />}
          </G>
        );
      default:
        return (
          <G>
            <Line x1={150} y1={132} x2={152} y2={216} {...st} strokeWidth={ghost ? 2.5 : 5} stroke={ghost ? '#FFFFFF' : '#8B5A2B'} />
            <Line x1={168} y1={132} x2={170} y2={216} {...st} strokeWidth={ghost ? 2.5 : 5} stroke={ghost ? '#FFFFFF' : '#8B5A2B'} />
            {[146, 162, 178, 194, 208].map((y) => (
              <Line key={y} x1={151} y1={y} x2={169} y2={y} {...st} strokeWidth={ghost ? 2 : 4} stroke={ghost ? '#FFFFFF' : '#A86B32'} />
            ))}
            <Line x1={100} y1={28} x2={100} y2={2} {...st} strokeWidth={ghost ? 2 : 3} />
            <Path d="M100 3 L128 10 L100 18 Z" fill={f('#FFD93D')} {...st} />
          </G>
        );
    }
  }
  if (build === 'castle') {
    const crenels = (x0: number, w: number, y: number) =>
      Array.from({ length: Math.floor(w / 24) + 1 }, (_, k) => (
        <Rect key={k} x={x0 + k * 24} y={y} width={13} height={12} fill={f('#C9D1DA')} {...st} />
      ));
    switch (i) {
      case 0:
        return (
          <G>
            {crenels(44, 110, 100)}
            <Rect x={44} y={110} width={112} height={102} fill={f('#C9D1DA')} {...st} />
            {!ghost && <Path d="M44 140 H156 M44 170 H156 M70 110 V140 M120 140 V170 M84 170 V212 M136 170 V212" stroke="#A7B1BD" strokeWidth={2} />}
          </G>
        );
      case 1:
        return (
          <G>
            {crenels(10, 40, 72)}
            {crenels(150, 40, 72)}
            <Rect x={10} y={82} width={42} height={130} fill={f('#B8C2CC')} {...st} />
            <Rect x={148} y={82} width={42} height={130} fill={f('#B8C2CC')} {...st} />
            <Rect x={25} y={112} width={12} height={20} rx={6} fill={f('#334155')} {...st} />
            <Rect x={163} y={112} width={12} height={20} rx={6} fill={f('#334155')} {...st} />
          </G>
        );
      case 2:
        return (
          <G>
            <Path d="M4 76 L31 22 L58 76 Z" fill={f('#4D96FF')} {...st} />
            <Path d="M142 76 L169 22 L196 76 Z" fill={f('#4D96FF')} {...st} />
          </G>
        );
      default:
        return (
          <G>
            <Path d="M78 212 V174 Q100 146 122 174 V212 Z" fill={f('#8B5A2B')} {...st} />
            {!ghost && <Path d="M89 212 V170 M100 212 V160 M111 212 V170" stroke="#5E3510" strokeWidth={2} />}
            <Line x1={31} y1={22} x2={31} y2={2} {...st} strokeWidth={ghost ? 2 : 3} />
            <Path d="M31 3 L52 9 L31 16 Z" fill={f('#FF6B8A')} {...st} />
            <Line x1={169} y1={22} x2={169} y2={2} {...st} strokeWidth={ghost ? 2 : 3} />
            <Path d="M169 3 L190 9 L169 16 Z" fill={f('#FFD93D')} {...st} />
            <Path d="M100 100 V82" {...st} />
            <Path d="M100 82 L118 88 L100 94 Z" fill={f('#6BCB77')} {...st} />
          </G>
        );
    }
  }
  // rocket
  switch (i) {
    case 0:
      return (
        <G>
          <Rect x={160} y={96} width={12} height={104} fill={f('#F59E0B')} {...st} />
          {!ghost && <Path d="M160 110 L172 126 M172 110 L160 126 M160 140 L172 156 M172 140 L160 156 M160 170 L172 186 M172 170 L160 186" stroke="#B45309" strokeWidth={2} />}
          <Rect x={26} y={198} width={148} height={14} rx={4} fill={f('#94A3B8')} {...st} />
        </G>
      );
    case 1:
      return (
        <G>
          <Path d="M72 198 V100 Q72 72 100 66 Q128 72 128 100 V198 Z" fill={f('#F8FAFC')} {...st} />
          <Rect x={72} y={156} width={56} height={12} fill={f('#EF4444')} {...st} />
        </G>
      );
    case 2:
      return (
        <G>
          <Path d="M72 148 L42 198 L72 192 Z" fill={f('#EF4444')} {...st} />
          <Path d="M128 148 L158 198 L128 192 Z" fill={f('#EF4444')} {...st} />
        </G>
      );
    default:
      return (
        <G>
          <Path d="M74 96 Q100 10 126 96 Q100 86 74 96 Z" fill={f('#EF4444')} {...st} />
          <Circle cx={100} cy={122} r={15} fill={f('#7DD3FC')} {...st} strokeWidth={ghost ? 2.5 : 5} />
          {!ghost && <Circle cx={95} cy={117} r={4} fill="#FFFFFF" />}
        </G>
      );
  }
}

/** What always stands at a site: the treehouse's tree; a dirt patch while building */
function Base({ build, building }: { build: BuildId; building: boolean }) {
  return (
    <G>
      <Ellipse cx={100} cy={214} rx={building ? 96 : 80} ry={building ? 12 : 7} fill={building ? '#C89B6B' : '#1F5F2A'} opacity={building ? 0.6 : 0.25} />
      {build === 'treehouse' && (
        <G>
          <Circle cx={100} cy={62} r={56} fill="#3FA34D" />
          <Circle cx={42} cy={88} r={36} fill="#3FA34D" />
          <Circle cx={158} cy={88} r={36} fill="#3FA34D" />
          <Circle cx={80} cy={40} r={20} fill="#5BC26A" />
          <Path d="M88 216 L92 110 L108 110 L112 216 Z" fill="#8B5A2B" />
          <Path d="M100 150 L72 128" stroke="#8B5A2B" strokeWidth={7} strokeLinecap="round" />
        </G>
      )}
    </G>
  );
}

interface BuildSiteProps {
  build: Build;
  built: number;
  /** Center x and bottom y, in world points */
  x: number;
  y: number;
  size: number;
  /** A piece being added right now: the child taps the hammer three times, then it drops in */
  addingPiece: number | null;
  /** A piece is waiting in the backpack for this site: a big hammer says "tap here" */
  ready?: boolean;
  onAdded: (complete: boolean) => void;
  onPress: () => void;
  /** Bumped to launch the finished rocket (Kaiten climbs in first) */
  launchKey?: number;
  /** The rocket is back on its pad */
  onLanded?: () => void;
  /** Night: the windows light up */
  night?: boolean;
}

function BuildSiteImpl({ build, built, x, y, size, addingPiece, ready = false, onAdded, onPress, launchKey = 0, onLanded, night }: BuildSiteProps) {
  const w = size;
  const h = size * (VB_H / VB_W);
  const done = built >= build.pieces.length;
  const drop = useRef(new Animated.Value(1)).current;
  // A new piece starts hidden on the very first frame (before the hammer), not after it
  const lastAdding = useRef<number | null>(null);
  if (addingPiece !== lastAdding.current) {
    lastAdding.current = addingPiece;
    if (addingPiece !== null) drop.setValue(0);
  }
  const hammer = useRef(new Animated.Value(0)).current;
  const hammerOn = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const launch = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [puffs, setPuffs] = useState(0);
  const [launching, setLaunching] = useState(false);

  // The next piece's outline breathes, so it's clear where the next piece goes
  useEffect(() => {
    if (done) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [done, pulse]);

  // Adding a piece: the child knocks with the hammer (three taps, with dust);
  // the piece rises a little with each knock, then drops into place
  const [knocks, setKnocks] = useState(0);
  const knocking = useRef(false);
  const lastKnockAt = useRef(0);
  const hint = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (addingPiece === null) return;
    drop.setValue(0);
    hammer.setValue(0);
    setKnocks(0);
    knocking.current = false;
    lastKnockAt.current = Date.now();
    Animated.timing(hammerOn, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    // Not tapping yet? Kaiten reminds them, once
    const t = setTimeout(() => {
      if (Date.now() - lastKnockAt.current > 5000) void say('Tap the hammer! Bonk, bonk, bonk!', 'chat');
    }, 6000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addingPiece]);

  // The hammer that says "tap me" (waiting piece, or mid-build)
  const showHint = ready || (addingPiece !== null && knocks < KNOCKS);
  useEffect(() => {
    if (!showHint) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hint, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(hint, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [showHint, hint]);

  const knock = () => {
    if (addingPiece === null || knocking.current || knocks >= KNOCKS) return;
    knocking.current = true;
    lastKnockAt.current = Date.now();
    const n = knocks + 1;
    setKnocks(n);
    void playEffect('bonk', 0.75);
    setPuffs((p) => p + 1);
    shake(wobble).start();
    Animated.sequence([
      Animated.timing(hammer, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hammer, { toValue: 0, duration: 110, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => {
      knocking.current = false;
    });
    if (n < KNOCKS) {
      // Rises a bit with each knock
      Animated.spring(drop, { toValue: 0.12 + (n / KNOCKS) * 0.3, friction: 5, useNativeDriver: true }).start();
      return;
    }
    const piece = addingPiece;
    Animated.sequence([
      Animated.delay(150),
      Animated.timing(hammerOn, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.spring(drop, { toValue: 1, friction: 4, tension: 70, useNativeDriver: true }),
    ]).start(() => {
      const complete = piece + 1 >= build.pieces.length;
      void playEffect(complete ? 'fanfare' : 'chime', 0.7);
      shake(wobble).start();
      onAdded(complete);
    });
  };

  // Blast off! Up and away, then it floats back down onto the pad
  useEffect(() => {
    if (!launchKey || build.id !== 'rocket') return;
    setLaunching(true);
    void playEffect('whee', 0.7);
    launch.setValue(0);
    Animated.sequence([
      Animated.timing(launch, { toValue: 0.08, duration: 500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(launch, { toValue: 1, duration: 1300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(launch, { toValue: 0, duration: 2200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      setLaunching(false);
      void playEffect('bonk', 0.5);
      onLanded?.();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchKey]);

  const press = () => {
    if (addingPiece !== null) {
      knock();
      return;
    }
    if (launching) return;
    if (!(build.id === 'rocket' && done)) {
      shake(wobble).start();
      void playEffect('pop', 0.5);
    }
    onPress();
  };

  // Rocket pieces (all but the pad) fly together when it launches
  const flies = (i: number) => build.id === 'rocket' && i > 0;
  const flyStyle = {
    transform: [
      { translateY: launch.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 4, -y - h * 1.6] }) },
      { translateX: launch.interpolate({ inputRange: [0, 0.02, 0.04, 0.06, 0.08, 1], outputRange: [0, -2, 2, -2, 0, 0] }) },
    ],
  };

  const layer = (i: number) => {
    const isNew = i === addingPiece;
    const content = (
      <Svg width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`} style={StyleSheet.absoluteFill}>
        <Piece build={build.id} i={i} />
      </Svg>
    );
    const style = [
      StyleSheet.absoluteFill,
      isNew && {
        opacity: drop.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-h * 0.6, 0] }) }],
      },
    ];
    return (
      <Animated.View key={`p${i}`} pointerEvents="none" style={style}>
        {flies(i) ? <Animated.View style={[StyleSheet.absoluteFill, flyStyle]}>{content}</Animated.View> : content}
      </Animated.View>
    );
  };

  const shown = Array.from({ length: Math.min(built, build.pieces.length) }, (_, i) => i);
  const ghosts = Array.from({ length: build.pieces.length }, (_, i) => i).filter((i) => i >= built || i === addingPiece);

  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={done ? build.name : `${build.name}, ${built} of ${build.pieces.length} pieces built`}
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: 'center bottom', transform: [{ rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-3deg', '3deg'] }) }] },
        ]}
      >
        <Svg width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`} style={StyleSheet.absoluteFill}>
          <Base build={build.id} building={!done} />
        </Svg>
        {/* The blueprint: outlines of the pieces still to come; the next one breathes */}
        {ghosts.map((i) => (
          <Animated.View
            key={`g${i}`}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { opacity: i === built ? pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) : 0.4 }]}
          >
            <Svg width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`}>
              <Piece build={build.id} i={i} ghost />
            </Svg>
          </Animated.View>
        ))}
        {shown.map(layer)}
        {launching && (
          <Animated.Text
            pointerEvents="none"
            style={[styles.abs, { left: w / 2 - w * 0.09, top: h * 0.86, fontSize: w * 0.18 }, flyStyle, { transform: [...flyStyle.transform, { rotate: '180deg' }] }]}
          >
            🔥
          </Animated.Text>
        )}
      </Animated.View>

      {/* At night the windows light up */}
      {night && ((build.id === 'treehouse' && built >= 2) || (build.id === 'castle' && built >= 2)) && (
        <Svg pointerEvents="none" width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`} style={StyleSheet.absoluteFill}>
          {build.id === 'treehouse' ? (
            <>
              <Rect x={61.5} y={83.5} width={25} height={19} rx={2} fill="#FFE27A" />
              <Path d="M74 83 V103 M61 93 H87" stroke="#5E3510" strokeWidth={2.5} />
            </>
          ) : (
            <>
              <Rect x={26.5} y={113.5} width={9} height={17} rx={4.5} fill="#FFE27A" />
              <Rect x={164.5} y={113.5} width={9} height={17} rx={4.5} fill="#FFE27A" />
            </>
          )}
        </Svg>
      )}
      {night && build.id === 'treehouse' && built >= 2 && <Glow x={(74 / VB_W) * w} y={(93 / VB_H) * h} r={w * 0.3} color="#FFE27A" />}
      {night && build.id === 'castle' && built >= 2 && (
        <>
          <Glow x={(31 / VB_W) * w} y={(122 / VB_H) * h} r={w * 0.2} color="#FFE27A" />
          <Glow x={(169 / VB_W) * w} y={(122 / VB_H) * h} r={w * 0.2} color="#FFE27A" />
        </>
      )}

      {/* The hammer at work */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.abs,
          {
            left: w * 0.56,
            top: h * 0.24,
            opacity: hammerOn,
            transformOrigin: 'right bottom',
            transform: [{ rotate: hammer.interpolate({ inputRange: [0, 1], outputRange: ['-35deg', '30deg'] }) }],
          },
        ]}
      >
        <Art emoji="🔨" size={w * 0.34} />
      </Animated.View>
      {puffs > 0 && <Dust key={puffs} x={w * 0.5} y={h * 0.62} size={w * 0.16} />}

      {!done && addingPiece === null && (
        <Text style={[styles.cone, { fontSize: w * 0.12, left: -w * 0.02, top: h * 0.86 }]}>🚧</Text>
      )}

      {/* Tap here! A bouncing hammer (and a pointing hand) over the site */}
      {showHint && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.hintBadge,
            {
              width: w * 0.3,
              height: w * 0.3,
              borderRadius: w * 0.15,
              left: w * 0.35,
              top: -w * 0.12,
              transform: [{ translateY: hint.interpolate({ inputRange: [0, 1], outputRange: [0, -w * 0.05] }) }, { scale: hint.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }],
            },
          ]}
        >
          {addingPiece !== null ? <Text style={{ fontSize: w * 0.17 }}>👆</Text> : <Art emoji="🔨" size={w * 0.21} />}
          {addingPiece !== null && (
            <View style={styles.dots}>
              {Array.from({ length: KNOCKS }, (_, i) => (
                <View key={i} style={[styles.dot, { width: w * 0.045, height: w * 0.045, borderRadius: w, backgroundColor: i < knocks ? '#F59E0B' : '#FFFFFF' }]} />
              ))}
            </View>
          )}
        </Animated.View>
      )}
    </Pressable>
  );
}

/** A puff of dust from a hammer knock */
function Dust({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <>
      {[-1, 1].map((d) => (
        <Animated.Text
          key={d}
          pointerEvents="none"
          style={[
            styles.abs,
            {
              left: x - size / 2,
              top: y - size / 2,
              fontSize: size,
              opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, d * size * 1.4] }) },
                { scaleX: d },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] }) },
              ],
            },
          ]}
        >
          💨
        </Animated.Text>
      ))}
    </>
  );
}

/** Kaiten's tent: tap it and someone inside snores */
function TentImpl({ x, y, size, onPress }: { x: number; y: number; size: number; onPress: () => void }) {
  const flap = useRef(new Animated.Value(0)).current;
  const w = size;
  const h = size * 0.8;
  return (
    <Pressable
      onPress={() => {
        shake(flap).start();
        void playEffect('pop', 0.4);
        onPress();
      }}
      accessibilityLabel="Tent"
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      <Animated.View style={{ transformOrigin: 'center bottom', transform: [{ skewX: flap.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] }) }] }}>
        <Svg width={w} height={h} viewBox="0 0 120 96">
          <Ellipse cx={60} cy={92} rx={56} ry={5} fill="#1F5F2A" opacity={0.25} />
          <Path d="M6 90 L60 8 L114 90 Z" fill="#FF8C42" stroke="#B45309" strokeWidth={3} strokeLinejoin="round" />
          <Path d="M60 8 L84 90 L114 90 Z" fill="#E07020" stroke="#B45309" strokeWidth={3} strokeLinejoin="round" />
          <Path d="M60 30 L42 90 L78 90 Z" fill="#5E3510" />
          <Path d="M60 30 L48 90 L60 90 Z" fill="#FFD9A0" />
          <Line x1={60} y1={8} x2={60} y2={0} stroke="#5E3510" strokeWidth={3} />
          <Path d="M60 1 L74 5 L60 9 Z" fill="#4D96FF" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

/** The campfire: flames flicker; tap and it flares up with sparks */
function CampfireImpl({ x, y, size, onPress }: { x: number; y: number; size: number; onPress: () => void }) {
  const flicker = useRef(new Animated.Value(0)).current;
  const flare = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.3, duration: 180, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.8, duration: 260, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0, duration: 200, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [flicker]);
  const w = size;
  const h = size;
  return (
    <Pressable
      onPress={() => {
        void playEffect('crackle', 0.8);
        Animated.sequence([
          Animated.timing(flare, { toValue: 1.7, duration: 160, useNativeDriver: true }),
          Animated.spring(flare, { toValue: 1, friction: 3, useNativeDriver: true }),
        ]).start();
        onPress();
      }}
      accessibilityLabel="Campfire"
      style={[styles.abs, { left: x - w / 2, top: y - h, width: w, height: h }]}
    >
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
        <Animated.View
          style={{
            position: 'absolute',
            bottom: h * 0.2,
            transformOrigin: 'center bottom',
            transform: [{ scale: flare }, { scaleY: flicker.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) }],
          }}
        >
          <Svg width={w * 0.6} height={h * 0.7} viewBox="0 0 60 70">
            <Path d="M30 2 C44 22 56 34 50 52 C46 64 36 68 30 68 C22 68 12 64 9 52 C5 38 18 30 22 16 C26 26 28 30 30 2 Z" fill="#FF6B2C" />
            <Path d="M30 22 C38 34 44 42 40 54 C38 62 34 66 30 66 C24 66 20 62 19 54 C18 46 26 40 30 22 Z" fill="#FFB020" />
            <Path d="M30 40 C34 46 36 52 34 58 C33 62 31 64 30 64 C28 64 26 62 25 58 C24 54 28 48 30 40 Z" fill="#FFF1A8" />
          </Svg>
        </Animated.View>
      </View>
      <Svg width={w} height={h} viewBox="0 0 100 100" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Ellipse cx={50} cy={92} rx={44} ry={7} fill="#1F5F2A" opacity={0.25} />
        <Rect x={14} y={78} width={72} height={11} rx={5} fill="#8B5A2B" transform="rotate(-12 50 84)" />
        <Rect x={14} y={78} width={72} height={11} rx={5} fill="#7A4A1E" transform="rotate(12 50 84)" />
        {[16, 30, 70, 84].map((cx, k) => (
          <Circle key={k} cx={cx} cy={k % 3 ? 92 : 89} r={6} fill="#9CA3AF" stroke="#6B7280" strokeWidth={1.5} />
        ))}
      </Svg>
    </Pressable>
  );
}

/** A wooden sign on a post */
function WoodSignImpl({ x, y, text, size }: { x: number; y: number; text: string; size: number }) {
  return (
    <View pointerEvents="none" style={[styles.abs, { left: x - size * 2, top: y - size * 1.6, width: size * 4, alignItems: 'center' }]}>
      <View style={[styles.signBoard, { paddingHorizontal: size * 0.35, paddingVertical: size * 0.12, borderRadius: size * 0.2 }]}>
        <Text style={[styles.signText, { fontSize: size * 0.36 }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
      <View style={{ width: size * 0.12, height: size * 0.6, backgroundColor: '#7A4A1E' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  cone: { position: 'absolute' },
  hintBadge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF7D6',
    borderWidth: 4,
    borderColor: '#F59E0B',
  },
  dots: { position: 'absolute', bottom: -14, flexDirection: 'row', gap: 4 },
  dot: { borderWidth: 2, borderColor: '#F59E0B' },
  signBoard: { backgroundColor: '#C98A4B', borderWidth: 3, borderColor: '#7A4A1E' },
  signText: { color: '#FFFFFF', fontWeight: '900' },
});

/** Memoized: the meadow re-renders often (footprints, sparkles); scenery needn't */
export const BuildSite = React.memo(BuildSiteImpl);
export const Tent = React.memo(TentImpl);
export const Campfire = React.memo(CampfireImpl);
export const WoodSign = React.memo(WoodSignImpl);
