import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop as GradStop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from '@/components/Text';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { currentStop, type DailyPath } from '@/lib/dailyPath';
import { TAP_LINES } from '@/lib/kaitenLines';
import { playEffect } from '@/lib/sfx';
import { isSpeaking, say } from '@/lib/speech';
import {
  addBuildPiece,
  backpackItems,
  BUILDS,
  buildPiece,
  CITY_BLOCKS,
  cityOpen,
  KNOCKS_TO_BUILD,
  nextScale,
  type CityBlock,
  currentBuild,
  dayNumber,
  getCamp,
  localDate,
  MAX_PLACED,
  nameOf,
  updateCamp,
  type BackpackItem,
  type Build,
  type BuildId,
  type CampState,
  type Placed,
} from '@/lib/camp';
import { getStickerCollection, type StickerCollection } from '@/lib/stickers';
import { addBonusTickets, getTickets } from '@/lib/tickets';
import { Burst, Bush, Butterfly, ChestArt, ChestBurst, ChestPointer, SpotPointer, TomorrowMoon, Firefly, Flower, Glow, shake, smoothPath, Tree, Twinkle } from './meadow/parts';
import { TINT, useTimeOfDay } from '@/lib/timeOfDay';
import { useEvent } from '@/lib/useEvent';
import { BuildSite, Campfire, Tent, WoodSign } from './meadow/CampZone';
import { Pond, SeaAndDock } from './meadow/PondZone';
import { PlacedThing } from './meadow/PlacedThing';
import { Backpack, type Rect as ScreenRect } from './meadow/Backpack';
import { TrailStop } from './meadow/TrailStop';
import { Art } from '@/components/art/StickerArt';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;
/** Walking speed, in points per second */
const WALK_SPEED = 300;
const HOP_MS = 340;
/** Long walks go faster, so crossing the meadow never takes long */
const MAX_HOPS = 7;

/** Where things sit on the trail, as fractions of the trail box: start, 3 stops, chest */
const POINTS = [
  { x: 0.5, y: 1.02 },
  { x: 0.27, y: 0.8 },
  { x: 0.73, y: 0.57 },
  { x: 0.3, y: 0.35 },
  { x: 0.6, y: 0.15 },
];

/** The three parts of the meadow, left to right */
const ZONES = [
  { emoji: '⛺', name: 'camp' },
  { emoji: '🚩', name: 'trail' },
  { emoji: '🐸', name: 'pond' },
] as const;

/** Where each build goes in the camp (fractions of the zone), and how big */
const SITES: Record<BuildId, { fx: number; fy: number; fw: number; fh: number }> = {
  treehouse: { fx: 0.27, fy: 0.5, fw: 0.46, fh: 0.36 },
  castle: { fx: 0.74, fy: 0.52, fw: 0.44, fh: 0.33 },
  rocket: { fx: 0.74, fy: 0.94, fw: 0.36, fh: 0.3 },
};

/** Kaiten's spot and the view (fractions of the world), kept while the child plays a game */
let lastSpot: { fx: number; fy: number } | null = null;
let lastScroll: number | null = null;
/** Stops finished the last time the world was shown: a new one gets a little celebration */
let lastDone: number | null = null;
/** The "swipe to look around" peek plays once per app launch */
let peeked = false;
/** The newest town piece Kaiten already pointed out */
let announcedFresh: string | undefined;
/** Kaiten mentions the sunset / the night once per app launch */
let saidTime = false;
/** The day-done sunset plays once a day (kept, so a relaunch doesn't replay it) */
const DAY_DONE_KEY = 'solimo_dayDoneShown';

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
type Pt = { x: number; y: number };

interface Props {
  width: number;
  height: number;
  path: DailyPath;
  onStopPress: (index: number) => void;
  onChestPress: () => void;
  /** The boat at the dock: sail to Palm Island */
  onSail: () => void;
  /** The finished rocket blasted off: fly to space */
  onSpaceTrip?: () => void;
  /** Kaiten went through the finished castle's gate: to Dinosaur Valley */
  onValleyTrip?: () => void;
  /** Bumped when the chest opens: tickets burst out of it */
  chestBurstKey: number;
  /** Bumped to reload the camp (after a chest gave a piece, or coming back from a game) */
  campKey: number;
  /** The ticket balance changed (a hidden ticket was found) */
  onTickets: (balance: number) => void;
  /** False while another screen covers home: no sounds or voice from the meadow */
  active: boolean;
  /** Both treasure chests (home and Palm Island) are open: the day is done */
  dayDone?: boolean;
}

/**
 * Home: a meadow wider than the screen. Drag to look around:
 *  - left: Kaiten's Camp, where chest pieces become a treehouse, a castle, a rocket,
 *  - middle: today's trail (three stops and the treasure chest),
 *  - right: a pond full of life, and the dock where the boat sails to Palm Island.
 * Tap anywhere and Kaiten walks there (the view follows him). Everything
 * answers a touch, one bush hides a ticket each day, and what the child wins
 * comes out of the backpack to be placed anywhere.
 */
export function AdventureWorld({ width, height, path, onStopPress, onChestPress, onSail, onSpaceTrip, onValleyTrip, chestBurstKey, campKey, onTickets, active, dayDone = false }: Props) {
  const W = width;
  // Read inside timers: a line queued on the meadow must not start inside a game
  const activeRef = useRef(active);
  activeRef.current = active;
  const H = height;
  const worldW = W * 3;
  const u = Math.min(W, H);
  const time = useTimeOfDay();

  // ---- Trail (middle zone)
  const suggested = currentStop(path);
  const allDone = suggested >= path.stops.length;
  const boxW = Math.min(W, H * 1.05);
  const trailLeft = W + (W - boxW) / 2;
  const pt = (i: number) => ({ x: trailLeft + POINTS[i].x * boxW, y: POINTS[i].y * H });
  const stopSize = Math.round(Math.max(68, Math.min(boxW * 0.21, H * 0.15, 150)));
  const kaitenH = stopSize * 1.55;
  const kaitenW = kaitenH * ASPECT;
  const trailD = useMemo(() => smoothPath(POINTS.map((_, i) => pt(i))), [W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Pond and sea (right zone)
  const pondC = { x: 2 * W + 0.38 * W, y: 0.4 * H };
  const pondRx = Math.min(0.32 * W, 0.34 * H);
  const pondRy = pondRx * 0.62;
  const seaX = 2 * W + 0.72 * W;
  const dockY = 0.74 * H;
  const dockSize = Math.max(56, u * 0.15);

  // Footpaths joining the camp, the trail and the dock
  const footD = useMemo(
    () =>
      smoothPath([
        { x: 0.45 * W, y: 0.8 * H },
        { x: 0.95 * W, y: 0.99 * H },
        pt(0),
        { x: 2.1 * W, y: 0.98 * H },
        { x: 2.5 * W, y: dockY + dockSize * 0.6 },
        { x: seaX - dockSize * 0.6, y: dockY + dockSize * 0.25 },
      ]),
    [W, H] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---- Camp state
  const [camp, setCamp] = useState<CampState | null>(null);
  const [stickers, setStickers] = useState<StickerCollection>({});
  const [prizes, setPrizes] = useState<string[]>([]);
  const [freshUid, setFreshUid] = useState<string | null>(null);
  /** A placed thing tapped to resize: shows ➕ / ➖ beside it */
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const selectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [adding, setAdding] = useState<{ build: BuildId; piece: number } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagBump, setBagBump] = useState(0);
  const [bagHot, setBagHot] = useState(false);
  const bagRect = useRef<ScreenRect | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [bigBursts, setBigBursts] = useState<Array<{ id: number; x: number; y: number; emojis: string[] }>>([]);

  // Shared by overlapping loads (focus and app-active can both fire at launch),
  // so the welcome gift is given once
  const welcoming = useRef<Promise<unknown> | null>(null);

  const loadCamp = useCallback(async () => {
    let c = await getCamp();
    if (!c.welcomed || welcoming.current) {
      welcoming.current ??= (async () => {
        // A first piece as a welcome gift, so the camp shows what it's for
        await updateCamp((s) => {
          s.welcomed = true;
        });
        await addBuildPiece();
        setTimeout(() => {
          setBagBump((k) => k + 1);
          if (activeRef.current) void say("Psst! Let's build something! Tap the hammer at my camp!", 'chat', { interrupt: false });
        }, 2500);
      })();
      await welcoming.current;
      c = await getCamp();
    }
    // A town piece unlocked in a game: Kaiten points it out once
    if (c.cityFresh && c.cityFresh !== announcedFresh && activeRef.current) {
      announcedFresh = c.cityFresh;
      const b = CITY_BLOCKS.find((x) => x.id === c.cityFresh);
      if (b) {
        setBagBump((k) => k + 1);
        void say(`We got a new ${b.name}! Open the backpack to build it!`, 'chat', { interrupt: false });
      }
    }
    const [st, t] = await Promise.all([getStickerCollection(), getTickets()]);
    setCamp(c);
    setStickers(st);
    setPrizes(t.owned);
  }, []);

  useEffect(() => {
    void loadCamp();
  }, [loadCamp, campKey]);

  const build = camp ? currentBuild(camp) : null;
  const items = useMemo(() => (camp ? backpackItems(camp, stickers, prizes) : []), [camp, stickers, prizes]);

  const siteOf = (id: BuildId) => {
    const s = SITES[id];
    const size = Math.min(s.fw * W, s.fh * H * (200 / 220));
    return { x: s.fx * W, y: s.fy * H, size };
  };

  // ---- Camera
  const scroller = useRef<{ scrollTo: (o: { x: number; y: number; animated: boolean }) => void } | null>(null);
  const sx = useRef(lastScroll !== null ? lastScroll * worldW : W);
  const [view, setView] = useState({ left: false, right: true, zone: 1 });
  const maxScroll = worldW - W;

  const scrollTo = (x: number, animated = true) => {
    const clamped = Math.min(Math.max(0, x), maxScroll);
    scroller.current?.scrollTo({ x: clamped, y: 0, animated });
    if (!animated) onScrollX(clamped);
  };
  const onScrollX = (x: number) => {
    sx.current = x;
    lastScroll = x / worldW;
    const next = { left: x > 24, right: x < maxScroll - 24, zone: Math.round(x / W) };
    setView((v) => (v.left === next.left && v.right === next.right && v.zone === next.zone ? v : next));
  };
  /** Keep a point in view: move the camera if it's near an edge */
  const follow = (x: number) => {
    if (x < sx.current + W * 0.2 || x > sx.current + W * 0.8) scrollTo(x - W / 2);
  };

  useEffect(() => {
    // Start where the child left off (or on the trail)
    const start = lastScroll !== null ? lastScroll * worldW : W;
    const t = setTimeout(() => scrollTo(start, false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  // ---- Kaiten
  const besideStop = (i: number) => {
    const p = pt(i + 1);
    const side = p.x < W * 1.5 ? 1 : -1;
    return { x: p.x + side * stopSize * 0.8, y: p.y + stopSize * 0.5 };
  };
  const besideChest = () => {
    const c = pt(4);
    return { x: c.x - stopSize * 1.15, y: c.y + stopSize * 0.6 };
  };
  const startSpot = (): Pt => {
    if (lastSpot) return { x: lastSpot.fx * worldW, y: lastSpot.fy * H };
    return allDone ? besideChest() : besideStop(suggested);
  };

  const feet = useRef(new Animated.ValueXY(startSpot())).current;
  const feetNow = useRef(startSpot());
  const facing = useRef(new Animated.Value(1)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(1)).current;
  /** Kaiten hides inside the rocket while it flies */
  const shown = useRef(new Animated.Value(1)).current;
  const [launchKey, setLaunchKey] = useState(0);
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
  const bigBurst = (x: number, y: number, emojis: string[]) => {
    const id = Date.now() + Math.random();
    setBigBursts((b) => [...b, { id, x, y, emojis }]);
    setTimeout(() => setBigBursts((b) => b.filter((p) => p.id !== id)), 1300);
  };

  /** Keep a spot on dry land: not in the sea, not in the pond, not off the meadow */
  const dryLand = (to: Pt): Pt => {
    let x = Math.min(Math.max(to.x, kaitenW / 2 + 4), seaX - kaitenW * 0.4);
    let y = Math.min(Math.max(to.y, kaitenH + 4), H - 6);
    const ex = (x - pondC.x) / (pondRx + kaitenW * 0.3);
    const ey = (y - pondC.y) / (pondRy + kaitenW * 0.15);
    const d = Math.hypot(ex, ey);
    if (d < 1) {
      const k = 1 / Math.max(d, 0.01);
      x = pondC.x + (x - pondC.x) * k;
      y = Math.min(Math.max(pondC.y + (y - pondC.y) * k, kaitenH + 4), H - 6);
      if (d < 0.01) y = pondC.y + pondRy + kaitenW * 0.2;
    }
    return { x, y };
  };

  /** Walk (little hops, leaving footprints) to a point; then() runs on arrival */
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
        // A footprint where he lands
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

  /** Climb (a few hops) straight to a spot, even off the ground: up a ladder, onto a wall */
  const climbTo = (to: Pt, then?: () => void) => {
    const from = feetNow.current;
    facing.setValue(to.x >= from.x ? 1 : -1);
    const hops = 3;
    for (let k = 0; k < hops; k++) setTimeout(() => void playEffect('hop', 0.35), k * HOP_MS);
    const one = Animated.sequence([
      Animated.timing(hop, { toValue: 0.7, duration: HOP_MS / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: HOP_MS / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    Animated.parallel([
      Animated.timing(feet, { toValue: to, duration: hops * HOP_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.loop(one, { iterations: hops }),
    ]).start(() => {
      feetNow.current = to;
      then?.();
    });
  };

  /**
   * Kaiten plays in a finished build: up the treehouse ladder to wave, onto the
   * castle wall like a king, or into the rocket for a trip to space.
   */
  const visitBuild = (b: Build) => {
    if (walking.current) return;
    const site = siteOf(b.id);
    const h = site.size * (220 / 200);
    const ground = { x: site.x + site.size * 0.62, y: site.y + 8 };
    if (b.id === 'rocket') {
      walkTo({ x: site.x, y: site.y + 6 }, () => {
        walking.current = true;
        void say('Three, two, one, blast off!', 'praise');
        // Up and away to space: the screen changes while the rocket is in the sky
        if (onSpaceTrip) {
          spaceTrip.current = true;
          setTimeout(onSpaceTrip, 1900);
        }
        // He hops in: shrinks into the rocket
        Animated.parallel([
          Animated.timing(hop, { toValue: 1.2, duration: 200, useNativeDriver: true }),
          Animated.timing(shown, { toValue: 0, duration: 260, useNativeDriver: true }),
        ]).start(() => {
          hop.setValue(0);
          setLaunchKey((k) => k + 1);
        });
      });
      return;
    }
    const up =
      b.id === 'treehouse'
        ? { x: site.x - site.size * 0.12, y: site.y - h + h * (118 / 220) }
        : { x: site.x, y: site.y - h + h * (100 / 220) };
    const bottom = b.id === 'treehouse' ? { x: site.x + site.size * 0.3, y: site.y + 4 } : { x: site.x, y: site.y + 6 };
    walkTo(bottom, () => {
      walking.current = true;
      climbTo(up, () => {
        if (b.id === 'treehouse') {
          burst(up.x, up.y - kaitenH, ['👋', '💛', '🐦']);
          void say('Hello from up here! I can see everything!', 'praise');
        } else {
          bigBurst(up.x, up.y - kaitenH, ['🚩', '✨', '🎆']);
          void playEffect('fanfare', 0.6);
          void say(
            onValleyTrip ? "I'm the king of the castle! And look, the gate opens to Dinosaur Valley! Let's go!" : "I'm the king of the castle!",
            'praise'
          );
        }
        joyJump(300);
        const toValley = b.id === 'castle' && !!onValleyTrip;
        setTimeout(
          () => {
            climbTo(ground, () => {
              walking.current = false;
              remember(ground);
              // Through the gate, to the dinosaurs
              // (not if the child went somewhere else from the HUD meanwhile)
              if (toValley) setTimeout(() => activeRef.current && onValleyTrip?.(), 300);
            });
          },
          toValley ? 4200 : 3200
        );
      });
    });
  };

  /** Gone to space: the rocket floats back onto its pad while we're away, quietly */
  const spaceTrip = useRef(false);
  const onLanded = () => {
    const site = siteOf('rocket');
    const p = { x: site.x + site.size * 0.6, y: site.y + 6 };
    feet.setValue(p);
    remember(p);
    Animated.timing(shown, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    joyJump(100);
    walking.current = false;
    if (spaceTrip.current) {
      spaceTrip.current = false;
      return;
    }
    void say('Whoa! I went all the way to space!', 'praise');
  };

  const joyJump = (delay = 0) => {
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
    }, delay);
  };

  // Back from a stop that got finished: Kaiten jumps for joy
  useEffect(() => {
    const doneNow = path.done.length;
    if (lastDone !== null && doneNow > lastDone) joyJump(600);
    lastDone = doneNow;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.done.length]);

  // Keep him in the same place when the screen changes size
  useEffect(() => {
    const p = startSpot();
    feet.setValue(p);
    feetNow.current = p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H]);

  // When he stands still for a while, he looks around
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

  // First visit this launch: the view peeks toward the camp, so kids see the meadow moves
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!camp || camp.explored || peeked) return;
    peeked = true;
    const t1 = setTimeout(() => {
      setHint(true);
      scrollTo(sx.current - W * 0.45);
    }, 3200);
    const t2 = setTimeout(() => scrollTo(W), 4300);
    const t3 = setTimeout(() => setHint(false), 7500);
    return () => [t1, t2, t3].forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camp?.explored]);

  // Kaiten notices the sunset or the night
  useEffect(() => {
    if (saidTime || time === 'day' || !camp || !active) return;
    const t = setTimeout(() => {
      saidTime = true;
      void say(time === 'night' ? "It's night time! Look, fireflies!" : 'The sun is going down. So pretty!', 'chat', { interrupt: false });
    }, 6000);
    return () => clearTimeout(t);
  }, [time, camp, active]);

  // ---- Guiding: the next thing to do, shown by going there
  const chestWaiting = allDone && !path.chestOpened;
  const boatWaiting = path.chestOpened && !dayDone;
  /** Both chests are open: the chest offers a bonus trail (once a day) */
  const bonusWaiting = dayDone && path.chestOpened && !path.bonus;
  // Back from the last game: Kaiten leads the way to the chest (the view follows)
  const ledToChest = useRef<string | null>(null);
  useEffect(() => {
    const lap = `${path.date}${path.bonus ? '+' : ''}`;
    if (!active || !chestWaiting || ledToChest.current === lap) return;
    ledToChest.current = lap;
    const t = setTimeout(() => walkTo(besideChest()), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, chestWaiting, path.date, path.bonus]);
  // The chest just opened: once the treasure has burst out, on to the boat
  const chestWasOpen = useRef(path.chestOpened);
  useEffect(() => {
    const opened = path.chestOpened && !chestWasOpen.current;
    chestWasOpen.current = path.chestOpened;
    if (!opened || dayDone) return;
    const t = setTimeout(() => {
      if (activeRef.current) walkTo({ x: seaX - dockSize * 2.1, y: dockY + dockSize * 0.7 });
    }, 4200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.chestOpened]);
  // The whole day is done (once a day): a little sunset with fireflies, then daylight again
  const dusk = useRef(new Animated.Value(0)).current;
  const [celebrating, setCelebrating] = useState(false);
  const toldDayDone = useRef(false);
  useEffect(() => {
    if (!dayDone || !active || toldDayDone.current) return;
    toldDayDone.current = true;
    let cancelled = false;
    void AsyncStorage.getItem(DAY_DONE_KEY).then((shown) => {
      if (cancelled || shown === path.date) return;
      void AsyncStorage.setItem(DAY_DONE_KEY, path.date);
      setCelebrating(true);
      Animated.sequence([
        Animated.timing(dusk, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.delay(9000),
        Animated.timing(dusk, { toValue: 0, duration: 3000, useNativeDriver: true }),
      ]).start(() => setCelebrating(false));
    });
    return () => {
      cancelled = true;
    };
  }, [dayDone, active, dusk, path.date]);
  // ...and each time home shows, Kaiten leads the way to what's left at camp
  // (as he says: a piece to build, or a new town piece in the backpack)
  const ledToCamp = useRef(false);
  // The camp reloads as home shows: read the newest one when it's time to go
  const campNow = useRef(camp);
  campNow.current = camp;
  useEffect(() => {
    if (!active) {
      ledToCamp.current = false;
      return;
    }
    if (!dayDone || ledToCamp.current) return;
    ledToCamp.current = true;
    const t = setTimeout(() => {
      const camp = campNow.current;
      if (!activeRef.current || !camp) return;
      const b = currentBuild(camp);
      if (camp.pieces > 0 && b) {
        const site = siteOf(b.id);
        walkTo({ x: site.x + site.size * 0.62, y: site.y + 8 });
      } else if (camp.cityFresh) {
        setBagBump((k) => k + 1);
      }
    }, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayDone, active]);

  const markExplored = () => {
    if (camp && !camp.explored) {
      setHint(false);
      void updateCamp((s) => {
        s.explored = true;
      }).then(setCamp);
    }
  };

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

  // ---- Touches
  const onMeadow = (pageX: number, pageY: number) => {
    setSelectedUid(null);
    const node = world.current;
    if (!node) return;
    // The world box doesn't scroll: add the camera's position
    node.measureInWindow((bx, by) => walkTo({ x: pageX - bx + sx.current, y: pageY - by }));
  };

  const light = () => {
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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

  const goZone = (dir: -1 | 1) => {
    const zone = Math.min(2, Math.max(0, Math.round(sx.current / W) + dir));
    void playEffect('whoosh', 0.4);
    markExplored();
    scrollTo(zone * W);
    const spots: Pt[] = [
      { x: 0.55 * W, y: 0.72 * H },
      allDone ? besideChest() : besideStop(suggested),
      { x: 2 * W + 0.3 * W, y: 0.86 * H },
    ];
    walkTo(spots[zone]);
    if (zone === 0) void say("Welcome to my camp! Let's build something!", 'chat');
    if (zone === 2) void say('The pond! Tap the frog!', 'chat');
  };

  // Camp
  const onPiece = async () => {
    if (!build || adding) return;
    setBagOpen(false);
    const site = siteOf(build.id);
    // He stands beside the site (not in front of it), so the piece going up is in plain view
    walkTo({ x: site.x + site.size * 0.62, y: site.y + 8 }, async () => {
      const r = await buildPiece();
      if (!r.build) return;
      const b: Build = r.build;
      setCamp(r.state);
      setAdding({ build: b.id, piece: r.piece });
      void say(`Let's add the ${b.pieces[r.piece]}! Tap the hammer three times!`, 'chat');
    });
  };

  const onAdded = (b: Build, complete: boolean) => {
    setAdding(null);
    const site = siteOf(b.id);
    if (complete) {
      bigBurst(site.x, site.y - site.size * 0.6, ['🎉', '⭐', '🎊', '✨']);
      joyJump(150);
      void say(
        b.id === 'rocket'
          ? 'Hooray! We built a Rocket! Tap it to fly to space!'
          : b.id === 'castle'
            ? 'Hooray! We built a Castle! Tap it, and we can go through the gate to Dinosaur Valley!'
            : `Hooray! We built a ${b.name}! Tap it!`,
        'praise'
      );
    } else {
      burst(site.x, site.y - site.size * 0.7, ['✨', '⭐', '✨']);
      const leftToBuild = (camp?.pieces ?? 0) > 0;
      void say(leftToBuild ? 'Yay! Tap the hammer to build more!' : 'Yay! Play the trail games to win more pieces!', 'praise');
    }
  };

  const onSite = (b: Build) => {
    if (!camp) return;
    const built = camp.built[b.id];
    if (built >= b.pieces.length) {
      visitBuild(b);
      return;
    }
    // A piece is waiting: tapping the site is all it takes to start building
    if (camp.pieces > 0 && build?.id === b.id) {
      void onPiece();
      return;
    }
    void say(b.id === 'rocket' ? 'Our Rocket! Win pieces on the trail, and we can fly to space!' : `Our ${b.name}! Play the trail games to win a piece for it!`, 'chat');
  };

  // Backpack
  const onCity = (c: CityBlock) => {
    if (!camp) return;
    if (!cityOpen(camp).includes(c.id)) {
      void playEffect('clink', 0.4);
      void say(`A ${c.name}! Play a game on the trail to get it!`, 'gentle');
      return;
    }
    void onItem({ kind: 'city', ref: c.id, emoji: c.emoji, name: c.name, left: 1 }, c);
  };

  const onItem = async (it: BackpackItem, city?: CityBlock) => {
    if (!camp) return;
    if (it.left <= 0) {
      const there = camp.placed.find((p) => p.kind === it.kind && p.ref === it.ref);
      if (there) scrollTo(there.fx * worldW - W / 2);
      void say(`The ${it.name} is already out on the meadow!`, 'chat');
      return;
    }
    if (camp.placed.length >= MAX_PLACED) {
      void say('The meadow is full! Drag something back into the backpack first.', 'gentle');
      return;
    }
    const x = Math.min(sx.current + W * (0.3 + Math.random() * 0.4), seaX - 40);
    const y = H * (0.4 + Math.random() * 0.35);
    const placed: Placed = {
      uid: `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`,
      kind: it.kind,
      ref: it.ref,
      emoji: it.emoji,
      fx: x / worldW,
      fy: y / H,
      ...(city ? { scale: city.scale } : {}),
      ...(city?.hammer ? { knocks: 0 } : {}),
    };
    setFreshUid(placed.uid);
    void playEffect('whoosh', 0.4);
    setTimeout(() => void playEffect('pop', 0.6), 450);
    const next = await updateCamp((s) => {
      s.placed.push(placed);
      // The new town piece stops sparkling once it's been used
      if (city && s.cityFresh === city.id) s.cityFresh = undefined;
    });
    setCamp(next);
    if (city?.hammer) {
      setBagOpen(false);
      void say(`A ${it.name}! Tap it three times to build it!`, 'chat');
    } else void say(`${it.name}!`, 'chat');
  };

  const inBag = (absX: number, absY: number) => {
    const r = bagRect.current;
    if (!r) return false;
    const pad = 24;
    return absX > r.x - pad && absX < r.x + r.w + pad && absY > r.y - pad && absY < r.y + r.h + pad;
  };
  const onDragAt = (absX: number, absY: number) => {
    const hot = inBag(absX, absY);
    setBagHot((h) => (h === hot ? h : hot));
  };
  const onDropAt = (uid: string, absX: number, absY: number) => {
    setBagHot(false);
    if (!inBag(absX, absY)) return false;
    void playEffect('pop', 0.6);
    setBagBump((k) => k + 1);
    void updateCamp((s) => {
      s.placed = s.placed.filter((p) => p.uid !== uid);
    }).then(setCamp);
    void say('Back in the backpack!', 'chat');
    return true;
  };
  const onMove = (uid: string, x: number, y: number) => {
    const cx = Math.min(Math.max(x, 20), seaX - 20);
    const cy = Math.min(Math.max(y, thingSize), H - 4);
    void updateCamp((s) => {
      const p = s.placed.find((q) => q.uid === uid);
      if (p) {
        p.fx = cx / worldW;
        p.fy = cy / H;
      }
    }).then(setCamp);
  };
  const onThingTap = (uid: string) => {
    const p = camp?.placed.find((q) => q.uid === uid);
    if (!p) return;
    // A building going up: each tap is a hammer knock
    if (p.knocks !== undefined && p.knocks < KNOCKS_TO_BUILD) {
      const n = p.knocks + 1;
      const done = n >= KNOCKS_TO_BUILD;
      void playEffect('bonk', 0.7);
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const at = { x: p.fx * worldW, y: p.fy * H };
      burst(at.x, at.y - thingSize * 0.4, ['💨', '💨']);
      if (done) {
        setTimeout(() => {
          void playEffect('chime', 0.7);
          bigBurst(at.x, at.y - thingSize, ['🎉', '⭐', '✨']);
          void say(`You built a ${nameOf(p)}!`, 'praise');
        }, 150);
      }
      // Shown at once; saved after (taps can be quick)
      setCamp((c) => (c ? { ...c, placed: c.placed.map((q) => (q.uid === uid ? { ...q, knocks: done ? undefined : n } : q)) } : c));
      void updateCamp((s) => {
        const q = s.placed.find((x) => x.uid === uid);
        if (!q || q.knocks === undefined) return;
        q.knocks = q.knocks + 1 >= KNOCKS_TO_BUILD ? undefined : q.knocks + 1;
      });
      return;
    }
    void playEffect('pop', 0.45);
    // Tapping also picks it, to make it bigger or smaller
    setSelectedUid(uid);
    clearTimeout(selectTimer.current);
    selectTimer.current = setTimeout(() => setSelectedUid(null), 6000);
    if (!isSpeaking()) void say(`${nameOf(p)}!`, 'chat');
  };

  const resize = (uid: string, dir: 1 | -1) => {
    const p = camp?.placed.find((q) => q.uid === uid);
    if (!p) return;
    const next = nextScale(p.scale, dir);
    clearTimeout(selectTimer.current);
    selectTimer.current = setTimeout(() => setSelectedUid(null), 6000);
    if (next === (p.scale ?? 1)) {
      void playEffect('clink', 0.4);
      return;
    }
    void playEffect(dir > 0 ? 'whee' : 'pop', 0.45);
    setCamp((c) => (c ? { ...c, placed: c.placed.map((q) => (q.uid === uid ? { ...q, scale: next } : q)) } : c));
    void updateCamp((s) => {
      const q = s.placed.find((x) => x.uid === uid);
      if (q) q.scale = next;
    });
  };

  // Hidden ticket: one bush a day
  const today = localDate();
  const luckyBush = dayNumber() % 4;
  const ticketWaiting = !!camp && camp.ticketFound !== today;
  const onTicket = async () => {
    const [, t] = await Promise.all([
      updateCamp((s) => {
        s.ticketFound = today;
      }).then(setCamp),
      addBonusTickets(1),
    ]);
    void playEffect('clink', 0.7);
    onTickets(t.balance);
    void say('Wow! You found a hidden ticket!', 'praise');
  };

  // Stable callbacks for the memoized scenery (so a footprint doesn't redraw every tree)
  const onMeadowE = useEvent(onMeadow);
  const burstE = useEvent(burst);
  const onTentE = useEvent(() => {
    burst(0.2 * W, 0.86 * H - Math.min(0.3 * W, 0.2 * H), ['💤', '💤', '😴']);
    void say('Shh! This is where we sleep. Zzz!', 'chat');
  });
  const onFireE = useEvent(() => {
    burst(0.46 * W, 0.93 * H - Math.min(0.17 * W, 0.12 * H), ['✨', '🔥', '✨', '🍡']);
    if (!isSpeaking()) void say('So warm and toasty! Marshmallows!', 'chat');
  });
  const onFrogE = useEvent(() => burst(pondC.x, pondC.y - pondRy, ['💚', '✨']));
  const onBoatE = useEvent(() => {
    if (walking.current) return;
    walkTo({ x: seaX - dockSize * 0.5, y: dockY + dockSize * 0.35 }, onSail);
  });
  const onTicketE = useEvent(() => void onTicket());
  const onAddedE = useEvent(onAdded);
  const onSiteE = useEvent(onSite);
  const onLandedE = useEvent(onLanded);
  const siteHandlers = useMemo(
    () =>
      Object.fromEntries(
        BUILDS.map((b) => [b.id, { added: (complete: boolean) => onAddedE(b, complete), press: () => onSiteE(b) }])
      ) as Record<BuildId, { added: (c: boolean) => void; press: () => void }>,
    [onAddedE, onSiteE]
  );
  const onMoveE = useEvent(onMove);
  const onThingTapE = useEvent(onThingTap);
  const onPinchResizeE = useEvent((uid: string, scale: number) => {
    void playEffect('pop', 0.35);
    setCamp((c) => (c ? { ...c, placed: c.placed.map((q) => (q.uid === uid ? { ...q, scale } : q)) } : c));
    void updateCamp((s) => {
      const q = s.placed.find((x) => x.uid === uid);
      if (q) q.scale = scale;
    });
  });
  const onDragAtE = useEvent(onDragAt);
  const onDropAtE = useEvent(onDropAt);
  const onDragStateE = useEvent((d: boolean) => setScrollEnabled(!d));

  // ---- Layout of the scenery
  const thingSize = Math.round(Math.min(Math.max(u * 0.16, 54), 120));
  const chest = pt(4);
  const chestW = stopSize * 1.3;
  const bushSize = Math.max(44, u * 0.11);
  const bushes = [
    { x: 0.1 * W, y: 0.68 * H, critter: 'bunny' as const },
    { x: W + 0.9 * W, y: 0.62 * H, critter: 'bird' as const },
    { x: 2 * W + 0.14 * W, y: 0.9 * H, critter: 'hedgehog' as const },
    { x: 2 * W + 0.66 * W, y: 0.13 * H, critter: 'bunny' as const },
  ];
  // The newest town piece comes first in the backpack, so it's in view
  const fresh = camp?.cityFresh;
  const cityList = useMemo(() => (fresh ? [...CITY_BLOCKS].sort((a, b) => Number(b.id === fresh) - Number(a.id === fresh)) : CITY_BLOCKS), [fresh]);
  const placedSorted = useMemo(() => (camp ? [...camp.placed].sort((a, b) => a.fy - b.fy) : []), [camp]);
  const selected = selectedUid ? camp?.placed.find((p) => p.uid === selectedUid) ?? null : null;
  /** A piece is waiting: the way to the camp shows a hammer */
  const pieceWaiting = (camp?.pieces ?? 0) > 0 && !!build;
  // A build shows once the one before it is done (or once it has pieces: a
  // castle started before the rocket moved ahead of it stays standing)
  const visibleBuilds = camp
    ? BUILDS.filter((b, i) => i === 0 || camp.built[b.id] > 0 || camp.built[BUILDS[i - 1].id] >= BUILDS[i - 1].pieces.length)
    : [];

  return (
    <View ref={world as never} style={{ width: W, height: H }}>
      <ScrollView
        ref={scroller as never}
        horizontal
        bounces={false}
        overScrollMode="never"
        scrollEnabled={scrollEnabled}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        contentOffset={{ x: sx.current, y: 0 }}
        onScroll={(e) => onScrollX(e.nativeEvent.contentOffset.x)}
        onScrollEndDrag={(e) => {
          if (Math.abs(e.nativeEvent.contentOffset.x - W) > W * 0.3) markExplored();
        }}
        style={{ width: W, height: H }}
        contentContainerStyle={{ width: worldW, height: H }}
      >
        <View style={{ width: worldW, height: H, overflow: 'hidden' }}>
          {/* The meadow: tapping it moves Kaiten */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={(e) => onMeadowE(e.nativeEvent.pageX, e.nativeEvent.pageY)}
            accessibilityLabel="Meadow. Tap to walk Kaiten there"
          >
            <MeadowGround W={W} H={H} trailD={trailD} footD={footD} stopSize={stopSize} />
          </Pressable>

          {/* ===== Left: Kaiten's Camp ===== */}
          <WoodSign x={0.5 * W} y={Math.max(0.13 * H, Math.max(48, u * 0.11) * 1.6 + 8)} text="⛺ Kaiten's Camp" size={Math.max(48, u * 0.11)} />
          <Tent
            x={0.2 * W}
            y={0.86 * H}
            size={Math.min(0.3 * W, 0.2 * H)}
            onPress={onTentE}
          />
          <Campfire
            x={0.46 * W}
            y={0.93 * H}
            size={Math.min(0.17 * W, 0.12 * H)}
            onPress={onFireE}
          />
          {visibleBuilds.map((b) => {
            const site = siteOf(b.id);
            return (
              <BuildSite
                key={b.id}
                build={b}
                built={camp?.built[b.id] ?? 0}
                x={site.x}
                y={site.y}
                size={site.size}
                addingPiece={adding?.build === b.id ? adding.piece : null}
                ready={pieceWaiting && build?.id === b.id && !adding}
                onAdded={siteHandlers[b.id].added}
                onPress={siteHandlers[b.id].press}
                launchKey={b.id === 'rocket' ? launchKey : 0}
                onLanded={onLandedE}
                night={time === 'night'}
              />
            );
          })}

          {/* ===== Middle: today's trail ===== */}
          {TREES.map((t, i) => (
            <Tree key={`t${i}`} x={W + t.x * W} y={t.y * H} size={u * t.r} dark={t.dark} onBurst={burstE} />
          ))}
          {FLOWERS.map((f, i) => (
            <Flower key={`f${i}`} x={W + f.x * W} y={f.y * H} color={f.c} size={Math.max(26, stopSize * 0.3)} onBurst={burstE} />
          ))}

          {(chestWaiting || bonusWaiting) && <ChestPointer x={chest.x} y={chest.y} size={chestW} pulse={pulse} />}
          {path.chestOpened && !bonusWaiting && <TomorrowMoon x={chest.x} y={chest.y} size={chestW} pulse={pulse} />}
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

          {/* ===== Right: the pond, the sea and the dock ===== */}
          <Pond cx={pondC.x} cy={pondC.y} rx={pondRx} ry={pondRy} onFrog={onFrogE} active={active && view.zone === 2} />
          <Tree x={2 * W + 0.1 * W} y={0.3 * H} size={u * 0.06} onBurst={burstE} />
          <Tree x={2 * W + 0.62 * W} y={0.97 * H} size={u * 0.055} dark onBurst={burstE} />
          {FLOWERS.slice(0, 4).map((f, i) => (
            <Flower key={`pf${i}`} x={2 * W + ((f.x + 0.31) % 0.75) * W} y={((f.y + 0.4) % 0.95) * H + 10} color={f.c} size={Math.max(26, stopSize * 0.3)} onBurst={burstE} />
          ))}
          <SeaAndDock
            seaX={seaX}
            width={worldW}
            height={H}
            dockY={dockY}
            size={dockSize}
            onBoat={onBoatE}
          />
          {boatWaiting && <SpotPointer x={seaX + dockSize * 0.91} y={dockY - dockSize * 0.28} size={dockSize * 1.5} pulse={pulse} from="above" />}

          {/* Bushes everywhere; one hides today's ticket */}
          {bushes.map((b, i) => (
            <React.Fragment key={`b${i}`}>
              <Bush
                x={b.x}
                y={b.y}
                size={bushSize}
                critter={b.critter}
                hasTicket={ticketWaiting && i === luckyBush}
                onTicket={onTicketE}
              />
              {ticketWaiting && i === luckyBush && <Twinkle x={b.x + bushSize * 0.5} y={b.y - bushSize * 0.9} size={bushSize * 0.4} delay={i * 300} />}
            </React.Fragment>
          ))}

          {/* Evening and night: the meadow dims, the campfire and windows glow, fireflies come out */}
          {TINT[time] && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: TINT[time] as string }]} />}
          {time !== 'day' && <Glow x={0.46 * W} y={0.93 * H - Math.min(0.17 * W, 0.12 * H) * 0.4} r={Math.min(0.17 * W, 0.12 * H) * (time === 'night' ? 2.4 : 1.6)} />}
          {/* The day-done sunset, in daylight: comes and goes */}
          {celebrating && time === 'day' && (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 110, 40, 0.24)', opacity: dusk }]} />
          )}
          {(time === 'night' || celebrating) &&
            FIREFLIES.map((f, i) => <Firefly key={`ff${i}`} x={f.x * worldW} y={f.y * H} range={u * 0.08} seed={i} />)}

          {/* What the child placed */}
          {/* Lower on the meadow is nearer: drawn last, so a city lines up front to back */}
          {placedSorted.map((p) => {
            const y = p.fy * H;
            const size = Math.round(thingSize * (0.8 + 0.45 * (y / H)) * (p.scale ?? 1));
            return (
              <PlacedThing
                selected={p.uid === selectedUid}
                onResize={onPinchResizeE}
                key={p.uid}
                item={p}
                x={p.fx * worldW}
                y={y}
                size={size}
                fresh={p.uid === freshUid}
                onMove={onMoveE}
                onTap={onThingTapE}
                onDragAt={onDragAtE}
                onDragState={onDragStateE}
                onDropAt={onDropAtE}
              />
            );
          })}

          {/* Make the picked thing bigger or smaller */}
          {selected && (
            <ResizeButtons
              x={selected.fx * worldW}
              y={selected.fy * H}
              size={Math.round(thingSize * (0.8 + 0.45 * selected.fy) * (selected.scale ?? 1))}
              btn={Math.max(46, u * 0.1)}
              onBigger={() => resize(selected.uid, 1)}
              onSmaller={() => resize(selected.uid, -1)}
            />
          )}

          {/* Footprints */}
          {steps.map((s) => (
            <Footprint key={s.id} x={s.x} y={s.y} size={Math.max(14, stopSize * 0.18)} flip={s.flip} />
          ))}

          {/* Butterflies, one per part of the meadow */}
          {[0, 1, 2].map((z) => (
            <Butterfly key={`bf${z}`} x0={z * W} width={W} height={H} seed={z} />
          ))}

          {/* Kaiten: tap him to play */}
          <Animated.View
            style={[
              styles.abs,
              { left: -kaitenW / 2, top: -kaitenH, width: kaitenW, height: kaitenH, zIndex: 20, opacity: shown, transform: feet.getTranslateTransform() },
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
          {bigBursts.map((b) => (
            <ChestBurst key={b.id} x={b.x} y={b.y} size={Math.max(26, stopSize * 0.3)} emojis={b.emojis} />
          ))}
          {chestBurstKey > 0 && <ChestBurst key={`chest${chestBurstKey}`} x={chest.x} y={chest.y} size={Math.max(26, stopSize * 0.3)} />}
        </View>
      </ScrollView>

      {/* Arrows to the other parts of the meadow (the meadow can also be dragged) */}
      {view.left && (
        <EdgeArrow
          side="left"
          emoji={pieceWaiting && view.zone === 1 ? '🔨' : ZONES[Math.max(0, view.zone - 1)].emoji}
          icon={chestWaiting && view.zone === 2 ? <ChestArt size={Math.max(48, u * 0.12) * 0.62} open={false} gems={[]} /> : undefined}
          glow={(chestWaiting && view.zone === 2) || (dayDone && pieceWaiting && view.zone === 1)}
          size={Math.max(48, u * 0.12)}
          top={H * 0.42}
          onPress={() => goZone(-1)}
        />
      )}
      {view.right && (
        <EdgeArrow
          side="right"
          emoji={boatWaiting && view.zone === 1 ? '⛵' : ZONES[Math.min(2, view.zone + 1)].emoji}
          icon={chestWaiting && view.zone === 0 ? <ChestArt size={Math.max(48, u * 0.12) * 0.62} open={false} gems={[]} /> : undefined}
          glow={(chestWaiting && view.zone === 0) || (boatWaiting && view.zone === 1)}
          size={Math.max(48, u * 0.12)}
          top={H * 0.42}
          onPress={() => goZone(1)}
        />
      )}
      {hint && <SwipeHint size={Math.max(44, u * 0.12)} />}

      <Backpack
        size={Math.max(58, u * 0.15)}
        open={bagOpen}
        onToggle={() => {
          const next = !bagOpen;
          setBagOpen(next);
          if (next && camp) {
            if (camp.pieces > 0 && build) void say(`A ${build.name} piece! Tap it to build!`, 'chat');
            else void say('Tap a house to build it on the meadow!', 'chat');
          }
        }}
        pieces={camp?.pieces ?? 0}
        build={build}
        onPiece={() => void onPiece()}
        items={items}
        onItem={(it) => void onItem(it)}
        city={cityList}
        cityOpen={camp ? cityOpen(camp) : []}
        cityFresh={camp?.cityFresh}
        onCity={onCity}
        hot={bagHot}
        bumpKey={bagBump}
        onRect={(r) => {
          bagRect.current = r;
        }}
      />
    </View>
  );
}

/**
 * The grass, paths and trail, drawn as one tile per screen width: one huge
 * picture (three screens wide, six thousand pixels on an iPad) is slow to
 * scroll on iOS, screen-sized tiles are not. Memoized: it never changes
 * while the child plays.
 */
const MeadowGround = React.memo(function MeadowGround({
  W,
  H,
  trailD,
  footD,
  stopSize,
}: {
  W: number;
  H: number;
  trailD: string;
  footD: string;
  stopSize: number;
}) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[0, 1, 2].map((tile) => (
        <Svg key={tile} width={W} height={H} viewBox={`${tile * W} 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id={`grass${tile}`} x1="0" y1="0" x2="0" y2="1">
              <GradStop offset="0" stopColor="#A5E09A" />
              <GradStop offset="1" stopColor="#5DB35C" />
            </LinearGradient>
          </Defs>
          <Rect x={tile * W} y={0} width={W} height={H} fill={`url(#grass${tile})`} />
          {tile === 0 && <Ellipse cx={0.5 * W} cy={0.62 * H} rx={0.48 * W} ry={0.36 * H} fill="#B9E3A0" opacity={0.7} />}
          {TUFTS.map((t, i) => (
            <Path
              key={i}
              d={`M ${tile * W + ((t.x + tile * 0.37) % 1) * W - 6} ${t.y * H} l 3 -9 l 3 9 l 3 -11 l 3 11`}
              stroke="#4E9F4C"
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          <Path d={footD} stroke="#E3C98C" strokeWidth={stopSize * 0.3} strokeLinecap="round" fill="none" opacity={0.8} />
          <Path d={footD} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2} strokeDasharray="2 14" strokeLinecap="round" fill="none" />
          {tile === 1 && (
            <>
              <Path d={trailD} stroke="#DDB66A" strokeWidth={stopSize * 0.62} strokeLinecap="round" fill="none" />
              <Path d={trailD} stroke="#F6D58E" strokeWidth={stopSize * 0.48} strokeLinecap="round" fill="none" />
              <Path d={trailD} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={3} strokeDasharray="2 16" strokeLinecap="round" fill="none" />
            </>
          )}
        </Svg>
      ))}
    </View>
  );
});

/** A footprint that fades */
export function Footprint({ x, y, size, flip }: { x: number; y: number; size: number; flip: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1500, useNativeDriver: true }).start();
  }, [t]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.abs,
        {
          left: x - size / 2 + (flip ? -size * 0.3 : size * 0.3),
          top: y - size * 0.6,
          fontSize: size,
          opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.5, 0] }),
        },
      ]}
    >
      👣
    </Animated.Text>
  );
}

/** A big friendly arrow at the edge of the screen, pointing to more meadow */
export function EdgeArrow({
  side,
  emoji,
  icon,
  glow = false,
  size,
  top,
  onPress,
}: {
  side: 'left' | 'right';
  emoji: string;
  /** Drawn in place of the emoji (the treasure chest) */
  icon?: React.ReactNode;
  /** This way is where to go next: the arrow lights up and nudges harder */
  glow?: boolean;
  size: number;
  top: number;
  onPress: () => void;
}) {
  const nudge = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(nudge, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(nudge, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [nudge]);
  const dir = side === 'left' ? -1 : 1;
  return (
    <Animated.View
      style={[
        styles.edge,
        side === 'left' ? { left: 6 } : { right: 6 },
        { top, transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, dir * (glow ? 14 : 6)] }) }] },
      ]}
    >
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={side === 'left' ? 'Go left' : 'Go right'}
        style={[styles.edgeBtn, glow && styles.edgeBtnGlow, { width: size, height: size * 1.25, borderRadius: size * 0.4 }]}
      >
        {icon ?? <Art emoji={emoji} size={size * 0.54} />}
        <Text style={[styles.edgeArrow, { fontSize: size * 0.36 }]}>{side === 'left' ? '◀' : '▶'}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

/** A hand swiping across, the first time: the meadow can be dragged */
function SwipeHint({ size }: { size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.Text style={{ fontSize: size, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [size, -size] }) }] }}>
        👆
      </Animated.Text>
    </View>
  );
}

/** Where fireflies hang out at night (fractions of the whole world) */
const FIREFLIES = [
  { x: 0.05, y: 0.3 }, { x: 0.13, y: 0.75 }, { x: 0.22, y: 0.45 }, { x: 0.3, y: 0.2 },
  { x: 0.38, y: 0.62 }, { x: 0.45, y: 0.3 }, { x: 0.55, y: 0.8 }, { x: 0.62, y: 0.4 },
  { x: 0.7, y: 0.18 }, { x: 0.75, y: 0.65 }, { x: 0.82, y: 0.85 }, { x: 0.9, y: 0.35 },
];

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
  shadow: { position: 'absolute', backgroundColor: 'rgba(15, 23, 42, 0.22)' },
  edge: { position: 'absolute', zIndex: 60 },
  edgeBtn: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 4,
  },
  edgeBtnGlow: { backgroundColor: '#FFE873', borderColor: '#F59E0B' },
  edgeArrow: { color: '#1E3A8A', fontWeight: '900', marginTop: -2 },
});

/** Big ➖ and ➕ beside a picked thing on the meadow */
function ResizeButtons({ x, y, size, btn, onBigger, onSmaller }: { x: number; y: number; size: number; btn: number; onBigger: () => void; onSmaller: () => void }) {
  const top = Math.max(4, y - size * 0.5 - btn / 2);
  const gap = size * 0.55 + btn * 0.15;
  return (
    <>
      {[
        { label: '➖', name: 'Make it smaller', left: x - gap - btn, onPress: onSmaller },
        { label: '➕', name: 'Make it bigger', left: x + gap, onPress: onBigger },
      ].map((b) => (
        <Pressable
          key={b.label}
          onPress={b.onPress}
          accessibilityRole="button"
          accessibilityLabel={b.name}
          hitSlop={8}
          style={[resizeStyles.btn, { left: b.left, top, width: btn, height: btn, borderRadius: btn / 2 }]}
        >
          <Text style={{ fontSize: btn * 0.5 }}>{b.label}</Text>
        </Pressable>
      ))}
    </>
  );
}

const resizeStyles = StyleSheet.create({
  btn: {
    position: 'absolute',
    zIndex: 65,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#4D96FF',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 0,
    elevation: 6,
  },
});
