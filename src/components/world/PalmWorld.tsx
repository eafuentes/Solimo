import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop as GradStop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { currentStop, type DailyPath } from '@/lib/dailyPath';
import { TAP_LINES } from '@/lib/kaitenLines';
import { playEffect } from '@/lib/sfx';
import { isSpeaking, say } from '@/lib/speech';
import { TINT, useTimeOfDay } from '@/lib/timeOfDay';
import { useEvent } from '@/lib/useEvent';
import { Burst, ChestArt, ChestBurst, ChestPointer, Firefly, shake, smoothPath, SpotPointer, TomorrowMoon } from './meadow/parts';
import { TrailStop } from './meadow/TrailStop';
import { EdgeArrow, Footprint } from './AdventureWorld';
import { Crab, MapSign, PalmTree, Parrot, Shell, ShoreAndDock, Volcano, Waterfall } from './palm/parts';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;
const WALK_SPEED = 300;
const HOP_MS = 340;
const MAX_HOPS = 7;

/**
 * Trail points across the island, left to right (the trail starts at the
 * landing by the dock; the first point is unused): three stops, then the chest at the foot of the volcano. x in screen widths
 * (the island is two wide), y as a fraction of the height.
 */
const POINTS = [
  { x: 0.42, y: 0.97 },
  { x: 0.66, y: 0.66 },
  { x: 1.0, y: 0.84 },
  { x: 1.3, y: 0.6 },
  { x: 1.62, y: 0.8 },
];

const ZONES = [
  { emoji: '🏖️', name: 'beach' },
  { emoji: '🌋', name: 'volcano' },
] as const;

/** Kept while the child plays a game: same spot and view on return */
let lastSpot: { fx: number; fy: number } | null = null;
let lastScroll: number | null = null;
let lastDone: number | null = null;

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
type Pt = { x: number; y: number };

interface Props {
  width: number;
  height: number;
  path: DailyPath;
  onStopPress: (index: number) => void;
  onChestPress: () => void;
  onSailHome: () => void;
  onMapPress: () => void;
  chestBurstKey: number;
  /** False while a game covers the island */
  active: boolean;
  /** Just landed: Kaiten hops off the boat */
  arriving: boolean;
}

/**
 * Palm Island, across the sea: a beach with a dock (the boat sails home),
 * palms, crabs, shells and a waterfall, and a second trail of three stops
 * winding up to a treasure chest under a smoking volcano. Two screens wide;
 * drag to look around, tap anywhere and Kaiten walks there.
 */
export function PalmWorld({ width, height, path, onStopPress, onChestPress, onSailHome, onMapPress, chestBurstKey, active, arriving }: Props) {
  const W = width;
  const H = height;
  const worldW = W * 2;
  const u = Math.min(W, H);
  const time = useTimeOfDay();

  const suggested = currentStop(path);
  const allDone = suggested >= path.stops.length;
  const boxW = Math.min(W, H * 1.05);
  const stopSize = Math.round(Math.max(68, Math.min(boxW * 0.21, H * 0.15, 150)));
  const kaitenH = stopSize * 1.55;
  const kaitenW = kaitenH * ASPECT;
  const pt = (i: number): Pt => ({ x: POINTS[i].x * W, y: POINTS[i].y * H });

  // The sea along the left edge, and the dock
  const seaW = Math.max(70, Math.min(W * 0.2, 180));
  const dockSize = Math.max(56, u * 0.15);
  const dockY = 0.42 * H;
  const landing = { x: seaW + dockSize * 1.3, y: dockY + dockSize * 0.45 };

  const trailD = useMemo(() => smoothPath([landing, ...POINTS.slice(1).map((_, i) => pt(i + 1))]), [W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Camera
  const scroller = useRef<{ scrollTo: (o: { x: number; y: number; animated: boolean }) => void } | null>(null);
  const sx = useRef(lastScroll !== null && !arriving ? lastScroll * worldW : 0);
  const [view, setView] = useState({ left: false, right: true, zone: 0 });
  const maxScroll = worldW - W;
  const scrollTo = (x: number, animated = true) => {
    const clamped = Math.min(Math.max(0, x), maxScroll);
    scroller.current?.scrollTo({ x: clamped, y: 0, animated });
    // Where the camera is headed, so a walk started now doesn't pull it back
    sx.current = clamped;
    if (!animated) onScrollX(clamped);
  };
  const onScrollX = (x: number) => {
    sx.current = x;
    lastScroll = x / worldW;
    const next = { left: x > 24, right: x < maxScroll - 24, zone: Math.round(x / W) };
    setView((v) => (v.left === next.left && v.right === next.right && v.zone === next.zone ? v : next));
  };
  const follow = (x: number) => {
    if (x < sx.current + W * 0.2 || x > sx.current + W * 0.8) scrollTo(x - W / 2);
  };
  useEffect(() => {
    const t = setTimeout(() => scrollTo(sx.current, false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  // ---- Kaiten
  const besideStop = (i: number): Pt => {
    const p = pt(i + 1);
    return { x: p.x - stopSize * 0.8, y: p.y + stopSize * 0.5 };
  };
  const besideChest = (): Pt => {
    const c = pt(4);
    return { x: c.x - stopSize * 1.15, y: c.y + stopSize * 0.6 };
  };
  // Arriving by boat: start on the landing (only once; later, where he was left)
  const fresh = useRef(arriving);
  const startSpot = (): Pt => {
    if (fresh.current || !lastSpot) return landing;
    return { x: lastSpot.fx * worldW, y: lastSpot.fy * H };
  };
  const feet = useRef(new Animated.ValueXY(startSpot())).current;
  const feetNow = useRef(startSpot());
  const facing = useRef(new Animated.Value(1)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(1)).current;
  const walking = useRef(false);
  const [bursts, setBursts] = useState<Array<{ id: number; x: number; y: number; emojis: string[] }>>([]);
  const [steps, setSteps] = useState<Array<{ id: number; x: number; y: number; flip: boolean }>>([]);
  const tapCount = useRef(0);
  const world = useRef<Measurable | null>(null);

  const remember = (p: Pt) => {
    feetNow.current = p;
    lastSpot = { fx: p.x / Math.max(1, worldW), fy: p.y / Math.max(1, H) };
  };
  const burst = (x: number, y: number, emojis: string[]) => {
    const id = Date.now() + Math.random();
    setBursts((b) => [...b, { id, x, y, emojis }]);
    setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 1100);
  };

  /** Stay on the island: out of the sea, inside the world */
  const dryLand = (to: Pt): Pt => ({
    x: Math.min(Math.max(to.x, seaW + kaitenW * 0.6), worldW - kaitenW / 2 - 4),
    y: Math.min(Math.max(to.y, kaitenH + 4), H - 6),
  });

  const walkTo = (to: Pt, then?: () => void) => {
    if (walking.current) return;
    const from = feetNow.current;
    const target = dryLand(to);
    const dist = Math.hypot(target.x - from.x, target.y - from.y);
    follow(target.x);
    if (dist < 8) {
      then?.();
      return;
    }
    walking.current = true;
    facing.setValue(target.x >= from.x ? 1 : -1);
    const hops = Math.min(MAX_HOPS, Math.max(2, Math.round(((dist / WALK_SPEED) * 1000) / HOP_MS)));
    for (let k = 0; k < hops; k++) {
      setTimeout(() => {
        void playEffect('hop', 0.3);
        const f = (k + 1) / hops;
        const id = Date.now() + Math.random();
        setSteps((s) => [...s.slice(-10), { id, x: from.x + (target.x - from.x) * f, y: from.y + (target.y - from.y) * f, flip: k % 2 === 0 }]);
        setTimeout(() => setSteps((s) => s.filter((p) => p.id !== id)), 1600);
      }, k * HOP_MS + HOP_MS * 0.9);
    }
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
      Animated.sequence([
        Animated.timing(squash, { toValue: 0.9, duration: 80, useNativeDriver: true }),
        Animated.spring(squash, { toValue: 1, friction: 3, useNativeDriver: true }),
      ]).start();
      then?.();
    });
  };

  const joyJump = (delay = 0) => {
    setTimeout(() => {
      const p = feetNow.current;
      burst(p.x, p.y - kaitenH * 0.7, ['⭐', '🎉', '🌺', '⭐']);
      Animated.sequence([
        Animated.timing(hop, { toValue: 1.6, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
      void playEffect('pop', 0.6);
    }, delay);
  };

  // Landed: hop off the dock onto the sand
  useEffect(() => {
    if (!arriving) return;
    remember(landing);
    fresh.current = false;
    const t = setTimeout(() => joyJump(0), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arriving]);

  // Back from a finished stop: a jump for joy
  useEffect(() => {
    const doneNow = path.done.length;
    if (lastDone !== null && doneNow > lastDone) joyJump(600);
    lastDone = doneNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.done.length]);

  useEffect(() => {
    const p = startSpot();
    feet.setValue(p);
    feetNow.current = p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  // Looks around when standing still
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      if (walking.current) return;
      Animated.sequence([
        Animated.timing(facing, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.timing(facing, { toValue: Math.random() > 0.5 ? 1 : -1, duration: 120, useNativeDriver: true }),
      ]).start();
    }, 6500);
    return () => clearInterval(id);
  }, [facing, active]);

  // Suggested stop glows; the chest wiggles when it can be opened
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

  // ---- Guiding: back from the last game, Kaiten leads the way to the chest;
  // once it's open, on to the boat home
  const chestWaiting = allDone && !path.chestOpened;
  const ledToChest = useRef<string | null>(null);
  useEffect(() => {
    if (!active || !chestWaiting || ledToChest.current === path.date) return;
    ledToChest.current = path.date;
    const t = setTimeout(() => walkTo(besideChest()), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, chestWaiting, path.date]);
  const chestWasOpen = useRef(path.chestOpened);
  useEffect(() => {
    const opened = path.chestOpened && !chestWasOpen.current;
    chestWasOpen.current = path.chestOpened;
    if (!opened) return;
    const t = setTimeout(() => walkTo(landing), 4200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.chestOpened]);

  // ---- Touches
  const light = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const onGround = (pageX: number, pageY: number) => {
    const node = world.current;
    if (!node) return;
    node.measureInWindow((bx, by) => walkTo({ x: pageX - bx + sx.current, y: pageY - by }));
  };
  const onStop = (i: number) => {
    if (walking.current) return;
    light();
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
    shake(wiggle).start();
    void playEffect('clink', 0.4);
    const left = path.stops.length - path.done.length;
    void say(`It's locked! Finish ${left} more ${left === 1 ? 'stop' : 'stops'} to open it!`, 'gentle');
  };
  const onKaiten = () => {
    if (walking.current) return;
    const line = TAP_LINES[tapCount.current++ % TAP_LINES.length];
    light();
    void playEffect('hop', 0.5);
    Animated.sequence([
      Animated.timing(hop, { toValue: 0.8, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
    const p = feetNow.current;
    burst(p.x, p.y - kaitenH * 0.8, ['❤️', '🌺', '💛']);
    if (!isSpeaking()) void say(line[1], 'chat');
  };
  const goZone = (dir: -1 | 1) => {
    const zone = Math.min(1, Math.max(0, Math.round(sx.current / W) + dir));
    void playEffect('whoosh', 0.4);
    scrollTo(zone * W);
    // Somewhere inside that part, so following him keeps the view there
    walkTo({ x: (zone + 0.5) * W, y: 0.9 * H });
    if (zone === 1) void say('The volcano! Tap it!', 'chat');
  };

  // Stable callbacks for memoized scenery
  const onGroundE = useEvent(onGround);
  const burstE = useEvent(burst);
  const onBoatE = useEvent(() => {
    if (walking.current) return;
    walkTo(landing, onSailHome);
  });
  const onMapE = useEvent(onMapPress);
  const onVolcanoE = useEvent((x: number, y: number, e: string[]) => {
    burst(x, y, e);
    if (!isSpeaking()) void say('Rumble rumble! A sleepy volcano!', 'chat');
  });

  const chest = pt(4);
  const chestW = stopSize * 1.3;
  const palmSize = Math.max(70, u * 0.2);
  const crabSize = Math.max(26, u * 0.06);

  return (
    <View ref={world as never} style={{ width: W, height: H }}>
      <ScrollView
        ref={scroller as never}
        horizontal
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        contentOffset={{ x: sx.current, y: 0 }}
        onScroll={(e) => onScrollX(e.nativeEvent.contentOffset.x)}
        style={{ width: W, height: H }}
        contentContainerStyle={{ width: worldW, height: H }}
      >
        <View style={{ width: worldW, height: H, overflow: 'hidden' }}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={(e) => onGroundE(e.nativeEvent.pageX, e.nativeEvent.pageY)}
            accessibilityLabel="Island. Tap to walk Kaiten there"
          >
            <IslandGround W={W} H={H} trailD={trailD} stopSize={stopSize} />
          </Pressable>

          {/* Behind the trail: the volcano and the waterfall */}
          <Volcano x={1.62 * W} y={0.56 * H} size={Math.min(0.62 * W, 0.62 * H)} onBurst={onVolcanoE} />
          <Waterfall x={1.06 * W} y={0.5 * H} size={Math.min(0.3 * W, 0.36 * H)} onBurst={burstE} />

          {/* Beach */}
          <ShoreAndDock seaW={seaW} height={H} dockY={dockY} size={dockSize} onBoat={onBoatE} />
          {path.chestOpened && (
            <SpotPointer
              x={Math.max(4, seaW - dockSize * 1.5 - dockSize * 1.6 * 0.55) + dockSize * 0.75}
              y={dockY - dockSize * 0.28}
              size={dockSize * 1.5}
              pulse={pulse}
              from="above"
            />
          )}
          <MapSign x={0.82 * W} y={0.34 * H} size={Math.max(46, u * 0.11)} onPress={onMapE} />
          <PalmTree x={0.52 * W} y={0.3 * H} size={palmSize} onBurst={burstE} />
          <Parrot x={0.52 * W + palmSize * 0.05} y={0.3 * H - palmSize * 1.15} size={Math.max(28, u * 0.065)} onBurst={burstE} />
          <PalmTree x={0.95 * W} y={0.6 * H} size={palmSize * 0.85} lean={-1} onBurst={burstE} />
          <Crab x={0.6 * W} y={0.9 * H} range={W * 0.18} size={crabSize} seed={0} onBurst={burstE} />
          <Crab x={0.35 * W} y={0.62 * H} range={W * 0.12} size={crabSize * 0.85} seed={1} onBurst={burstE} />
          <Shell x={0.78 * W} y={0.78 * H} size={crabSize * 0.9} emoji="🐚" onBurst={burstE} />
          <Shell x={0.3 * W} y={0.82 * H} size={crabSize * 0.9} emoji="⭐" onBurst={burstE} />

          {/* Jungle side */}
          <PalmTree x={1.18 * W} y={0.97 * H} size={palmSize * 0.9} onBurst={burstE} />
          <PalmTree x={1.92 * W} y={0.62 * H} size={palmSize} lean={-1} onBurst={burstE} />
          <Parrot x={1.92 * W - palmSize * 0.05} y={0.62 * H - palmSize * 1.15} size={Math.max(28, u * 0.065)} onBurst={burstE} />
          <PalmTree x={1.45 * W} y={0.36 * H} size={palmSize * 0.7} onBurst={burstE} />
          <Crab x={1.82 * W} y={0.97 * H} range={W * 0.14} size={crabSize} seed={2} onBurst={burstE} />

          {/* The trail */}
          {chestWaiting && <ChestPointer x={chest.x} y={chest.y} size={chestW} pulse={pulse} from="above" />}
          {path.chestOpened && <TomorrowMoon x={chest.x} y={chest.y} size={chestW} pulse={pulse} />}
          <TouchableOpacity
            onPress={onChest}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={path.chestOpened ? 'Treasure chest, opened' : allDone ? 'Open the treasure chest!' : 'Treasure chest, locked'}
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
          {path.stops.map((id, i) => (
            <TrailStop
              key={`${id}-${i}`}
              id={id}
              index={i}
              x={pt(i + 1).x}
              y={pt(i + 1).y}
              baseSize={stopSize}
              done={path.done.includes(i)}
              isNext={i === suggested}
              pulse={pulse}
              onPress={onStop}
            />
          ))}

          {TINT[time] && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: TINT[time] as string }]} />}
          {time === 'night' &&
            FIREFLIES.map((f, i) => <Firefly key={`ff${i}`} x={f.x * worldW} y={f.y * H} range={u * 0.08} seed={i} />)}

          {steps.map((s) => (
            <Footprint key={s.id} x={s.x} y={s.y} size={Math.max(14, stopSize * 0.18)} flip={s.flip} />
          ))}

          <Animated.View
            style={[styles.abs, { left: -kaitenW / 2, top: -kaitenH, width: kaitenW, height: kaitenH, zIndex: 20, transform: feet.getTranslateTransform() }]}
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
          {chestBurstKey > 0 && <ChestBurst key={`chest${chestBurstKey}`} x={chest.x} y={chest.y} size={Math.max(26, stopSize * 0.3)} />}
        </View>
      </ScrollView>

      {view.left && (
        <EdgeArrow
          side="left"
          emoji={path.chestOpened ? '⛵' : ZONES[0].emoji}
          glow={path.chestOpened}
          size={Math.max(48, u * 0.12)}
          top={H * 0.42}
          onPress={() => goZone(-1)}
        />
      )}
      {view.right && (
        <EdgeArrow
          side="right"
          emoji={ZONES[1].emoji}
          icon={chestWaiting && view.zone === 0 ? <ChestArt size={Math.max(48, u * 0.12) * 0.62} open={false} gems={[]} /> : undefined}
          glow={chestWaiting && view.zone === 0}
          size={Math.max(48, u * 0.12)}
          top={H * 0.42}
          onPress={() => goZone(1)}
        />
      )}
    </View>
  );
}

/** Sand on the beach side, jungle green on the volcano side, and the trail; one tile per screen */
const IslandGround = React.memo(function IslandGround({ W, H, trailD, stopSize }: { W: number; H: number; trailD: string; stopSize: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[0, 1].map((tile) => (
        <Svg key={tile} width={W} height={H} viewBox={`${tile * W} 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id={`sand${tile}`} x1="0" y1="0" x2="1" y2="0">
              <GradStop offset="0" stopColor="#FBE7B5" />
              <GradStop offset="1" stopColor="#F2D48E" />
            </LinearGradient>
            <LinearGradient id={`jungle${tile}`} x1="0" y1="0" x2="0" y2="1">
              <GradStop offset="0" stopColor="#8FD48A" />
              <GradStop offset="1" stopColor="#4FA55A" />
            </LinearGradient>
          </Defs>
          <Rect x={tile * W} y={0} width={W} height={H} fill={`url(#sand${tile})`} />
          {/* The jungle starts past the beach, with a wavy edge */}
          <Path
            d={`M ${0.86 * W} 0 Q ${0.78 * W} ${H * 0.3} ${0.9 * W} ${H * 0.55} T ${0.84 * W} ${H} H ${2 * W} V 0 Z`}
            fill={`url(#jungle${tile})`}
          />
          {tile === 0 && (
            <>
              <Ellipse cx={0.6 * W} cy={0.55 * H} rx={0.08 * W} ry={0.02 * H} fill="#E9C77D" opacity={0.6} />
              <Ellipse cx={0.4 * W} cy={0.3 * H} rx={0.06 * W} ry={0.015 * H} fill="#E9C77D" opacity={0.6} />
            </>
          )}
          {tile === 1 &&
            JUNGLE_TUFTS.map((t, i) => (
              <Path key={i} d={`M ${W + t.x * W - 8} ${t.y * H} q 4 -14 8 0 q 4 -16 8 0`} stroke="#3B8A45" strokeWidth={3} fill="none" strokeLinecap="round" />
            ))}
          <Path d={trailD} stroke="#D9B26A" strokeWidth={stopSize * 0.62} strokeLinecap="round" fill="none" />
          <Path d={trailD} stroke="#F5DFA8" strokeWidth={stopSize * 0.48} strokeLinecap="round" fill="none" />
          <Path d={trailD} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={3} strokeDasharray="2 16" strokeLinecap="round" fill="none" />
        </Svg>
      ))}
    </View>
  );
});

const JUNGLE_TUFTS = [
  { x: 0.2, y: 0.2 }, { x: 0.5, y: 0.95 }, { x: 0.82, y: 0.3 }, { x: 0.12, y: 0.68 }, { x: 0.7, y: 0.98 }, { x: 0.9, y: 0.86 },
];
const FIREFLIES = [
  { x: 0.55, y: 0.3 }, { x: 0.62, y: 0.7 }, { x: 0.7, y: 0.2 }, { x: 0.78, y: 0.55 }, { x: 0.86, y: 0.9 }, { x: 0.94, y: 0.4 },
];

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  shadow: { position: 'absolute', backgroundColor: 'rgba(15, 23, 42, 0.22)' },
});
