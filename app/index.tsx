import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Easing, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { ParentCornerModal } from '@/components/ParentCornerModal';
import { ParentGate } from '@/components/ParentGate';
import { VoiceButton } from '@/components/VoiceButton';
import { AdventureWorld } from '@/components/world/AdventureWorld';
import { SeaVoyage } from '@/components/world/SeaVoyage';
import { SpaceLaunch } from '@/components/space/SpaceLaunch';
import { isOnboardingDone } from '@/lib/storage';
import { addBonusTickets, getTickets } from '@/lib/tickets';
import { countOwned, getStickerCollection, STICKERS } from '@/lib/stickers';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { addBuildPiece, currentBuild, getCamp } from '@/lib/camp';
import { CHEST_TICKETS, currentStop, getDailyPath, markChestOpened, startBonusTrail, type DailyPath } from '@/lib/dailyPath';
import { useLayout } from '@/lib/layout';
import { SKY, useTimeOfDay } from '@/lib/timeOfDay';
import { playEffect } from '@/lib/sfx';
import { say, stopSpeaking } from '@/lib/speech';
import { Art } from '@/components/art/StickerArt';

/** The balance shown last time, so a rise can be celebrated on the plank */
let lastShownBalance: number | null = null;

/**
 * Home: today's adventure trail.
 *
 * The whole screen is the trail (three quick stops and a treasure chest), with
 * a small row of game buttons on top and Kaiten's speech bubble at the bottom.
 * Kaiten says what to do, so a child who can't read yet can play alone.
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const time = useTimeOfDay();

  const [isLoading, setIsLoading] = useState(true);
  const [path, setPath] = useState<DailyPath | null>(null);
  /** Palm Island's chest is open too: everything is done for today */
  const [palmDone, setPalmDone] = useState(false);
  /** What's waiting at camp, for what Kaiten suggests once the day is done */
  const [campWaiting, setCampWaiting] = useState<'build' | 'town' | null>(null);
  const [balance, setBalance] = useState(0);
  const [stickerCount, setStickerCount] = useState(0);
  const [gateVisible, setGateVisible] = useState(false);
  const [parentCornerVisible, setParentCornerVisible] = useState(false);
  const [trailBox, setTrailBox] = useState({ w: 0, h: 0 });
  const [burstKey, setBurstKey] = useState(0);
  const [campKey, setCampKey] = useState(0);
  /** False while a game (or the map, shop...) covers home: the meadow goes quiet */
  const [focused, setFocused] = useState(true);
  /** Sailing to Palm Island */
  const [sailing, setSailing] = useState(false);
  const [launching, setLaunching] = useState(false);
  const plankBump = useRef(new Animated.Value(0)).current;

  const loadHome = useCallback(async () => {
    if (!(await isOnboardingDone())) {
      router.replace('/onboarding');
      return;
    }
    const [p, palm, tickets, stickers, camp] = await Promise.all([
      getDailyPath(),
      getDailyPath('palm'),
      getTickets(),
      getStickerCollection(),
      getCamp(),
    ]);
    setPath(p);
    setPalmDone(palm.chestOpened);
    setCampWaiting(camp.pieces > 0 && currentBuild(camp) ? 'build' : camp.cityFresh ? 'town' : null);
    setBalance(tickets.balance);
    setStickerCount(countOwned(stickers));
    setCampKey((k) => k + 1);
    setIsLoading(false);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      void loadHome();
      setFocused(true);
      return () => {
        setFocused(false);
        stopSpeaking();
      };
    }, [loadHome])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void loadHome();
    });
    return () => sub.remove();
  }, [loadHome]);

  // Tickets went up since last time (a stop was finished): bump the plank with a clink
  useEffect(() => {
    if (isLoading) return;
    if (lastShownBalance !== null && balance > lastShownBalance) {
      setTimeout(() => {
        void playEffect('clink', 0.6);
        plankBump.setValue(0);
        Animated.sequence([
          Animated.timing(plankBump, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(plankBump, { toValue: 0, friction: 3, useNativeDriver: true }),
        ]).start();
      }, 500);
    }
    lastShownBalance = balance;
  }, [balance, isLoading, plankBump]);

  const next = path ? currentStop(path) : 0;
  const allDone = !!path && next >= path.stops.length;
  const dayDone = !!path?.chestOpened && palmDone;

  // What Kaiten says, for where the child is on the trail
  const line = useMemo(() => {
    if (!path) return '';
    if (dayDone) {
      // Only suggest what there really is to do. Before the bonus trail, the
      // chest offers one more treasure for a child who wants to keep going.
      const more = path.bonus ? null : 'Want more? Tap the treasure chest for a bonus trail!';
      if (campWaiting === 'build')
        return `We did everything today! Follow me to camp, and let's build with your new piece! ${more ?? 'Come back tomorrow for new treasure!'}`;
      if (campWaiting === 'town')
        return `We did everything today! Open the backpack, and put your new town piece on the meadow! ${more ?? 'Come back tomorrow for new treasure!'}`;
      return `We did everything today! You can play in our meadow. ${more ?? 'Come back tomorrow for a new adventure!'}`;
    }
    if (path.chestOpened) return "You found the treasure! Now tap the boat, and let's sail to Palm Island!";
    if (allDone) return 'You did all the games! Follow me to the treasure chest!';
    const island = getIslandByActivityId(path.stops[next]).islandName;
    if (path.bonus && path.done.length === 0) return `Bonus trail! Tap a stop, and I'll walk there. How about ${island}?`;
    if (path.done.length === 0) return `Let's go on an adventure! Tap a stop, and I'll walk there. How about ${island}?`;
    const left = path.stops.length - path.done.length;
    return `Yay! ${left === 1 ? 'One more game' : `${left} more games`}, and we can open the treasure chest!`;
  }, [path, next, allDone, dayDone, campWaiting]);

  // Say it whenever the trail is shown or changes
  useEffect(() => {
    if (isLoading || !line || !focused) return;
    const t = setTimeout(() => void say(line, 'chat', { interrupt: false }), 700);
    return () => clearTimeout(t);
  }, [isLoading, line, focused]);

  const openStop = (i: number) => {
    if (!path) return;
    stopSpeaking();
    router.push({ pathname: '/activity', params: { activityId: path.stops[i], stop: String(i) } });
  };

  const chestBusy = useRef(false);
  const openChest = async () => {
    if (!path) return;
    if (path.chestOpened && dayDone && !path.bonus) {
      // Keep going: three new games and one more chest
      const bonus = await startBonusTrail();
      if (bonus) {
        void playEffect('chime', 0.6);
        setPath(bonus);
        void say('Bonus trail! Three new games, and one more treasure chest!', 'praise');
        return;
      }
    }
    if (path.chestOpened) {
      void say(dayDone ? 'Come back tomorrow for a new treasure!' : "Come back tomorrow for a new treasure! Now let's sail to Palm Island!", 'chat');
      return;
    }
    if (!allDone || chestBusy.current) return;
    // A double tap must not pay twice: block it now, and only pay if storage
    // agrees the chest was still closed
    chestBusy.current = true;
    const opened = await markChestOpened();
    chestBusy.current = false;
    if (!opened) return;
    void playEffect('chime', 0.7);
    setBurstKey((k) => k + 1);
    const [tickets, camp] = await Promise.all([addBonusTickets(CHEST_TICKETS), addBuildPiece()]);
    setPath({ ...opened });
    setBalance(tickets.balance);
    setCampWaiting(camp.pieces > 0 && currentBuild(camp) ? 'build' : camp.cityFresh ? 'town' : null);
    setCampKey((k) => k + 1);
    // Every chest also holds a build piece for Kaiten's Camp (until everything is built)
    const b = currentBuild(camp);
    void say(
      b && camp.pieces > 0
        ? `Treasure! ${CHEST_TICKETS} tickets, and a ${b.name} piece for my camp!${palmDone ? '' : " Now let's sail to Palm Island!"}`
        : `Treasure! You found ${CHEST_TICKETS} bonus tickets!${palmDone ? '' : " Now let's sail to Palm Island!"}`,
      'praise'
    );
  };

  const sail = () => {
    stopSpeaking();
    setSailing(true);
  };

  const go = (route: '/map' | '/shop' | '/stickers' | '/studio' | '/palm') => {
    stopSpeaking();
    router.push(route);
  };

  if (isLoading || !path) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  const btn = s(50);
  const sidePad = Math.max(12, insets.left, insets.right);

  return (
    <View style={[styles.container, { backgroundColor: GROUND[time] }]}>
      {/* Sky band behind the buttons */}
      <View pointerEvents="none" style={[styles.sky, { height: insets.top + btn + s(28), backgroundColor: SKY[time] }]}>
        {time === 'night' && (
          <>
            <Text style={[styles.skyThing, { fontSize: s(26), top: insets.top + s(6), left: '46%' }]}>🌙</Text>
            {STARS.map((st, i) => (
              <Text key={i} style={[styles.skyThing, { fontSize: s(10), top: insets.top + st.y * (btn + s(10)), left: `${st.x * 100}%`, opacity: 0.9 }]}>
                ✦
              </Text>
            ))}
          </>
        )}
        {time === 'sunset' && (
          <View style={[styles.sun, { width: s(44), height: s(44), borderRadius: s(22), top: insets.top + btn * 0.55, left: '45%' }]} />
        )}
      </View>

      {/* Top row: tickets (opens the shop), then map, stickers, coloring, grown-ups */}
      <View style={[styles.hud, { paddingTop: insets.top + s(8), paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => go('/shop')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`${balance} tickets. Open the shop`}
        >
          <Animated.View
            style={[
              styles.plank,
              {
                height: btn,
                paddingHorizontal: s(14),
                borderRadius: s(16),
                transform: [{ scale: plankBump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
              },
            ]}
          >
            <Art emoji="🎟" size={s(34)} />
            <Text style={[styles.plankText, { fontSize: s(24) }]}>{balance}</Text>
          </Animated.View>
        </TouchableOpacity>
        <View style={[styles.hudRight, { gap: s(8) }]}>
          <HudButton
            size={btn}
            color="#FF8FB1"
            shade="#D9608A"
            emoji="📒"
            label={`Sticker book, ${stickerCount} of ${STICKERS.length}`}
            onPress={() => go('/stickers')}
          />
          <HudButton size={btn} color="#A78BFA" shade="#6D28D9" emoji="🖍️" label="Coloring studio" onPress={() => go('/studio')} />
          <TouchableOpacity
            onPress={() => setGateVisible(true)}
            style={[styles.lockBtn, { width: btn * 0.8, height: btn * 0.8, borderRadius: btn * 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Grown-ups"
          >
            <Text style={{ fontSize: s(16) }}>🔒</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* The trail fills the space between the buttons and Kaiten's bubble */}
      <View style={styles.trailArea} onLayout={(e) => setTrailBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {trailBox.w > 0 && (
          <AdventureWorld
            width={trailBox.w}
            height={trailBox.h}
            path={path}
            onStopPress={openStop}
            onChestPress={() => void openChest()}
            onSail={sail}
            onSpaceTrip={() => {
              stopSpeaking();
              setLaunching(true);
            }}
            onValleyTrip={() => {
              stopSpeaking();
              router.push('/dinos');
            }}
            chestBurstKey={burstKey}
            campKey={campKey}
            onTickets={setBalance}
            active={focused}
            dayDone={dayDone}
          />
        )}
      </View>

      {/* Kaiten's speech bubble: tap the speaker to hear it again */}
      <View
        style={[
          styles.bubble,
          {
            marginLeft: sidePad,
            marginRight: sidePad,
            marginBottom: insets.bottom + s(10),
            padding: s(12),
            borderRadius: s(22),
            gap: s(10),
            maxWidth: 640,
          },
        ]}
      >
        <VoiceButton text={line} />
        <Text style={[styles.bubbleText, { fontSize: s(17) }]}>{line}</Text>
      </View>

      {launching && (
        <SpaceLaunch
          to="space"
          onDone={() => {
            router.push('/space');
            setTimeout(() => setLaunching(false), 600);
          }}
        />
      )}

      {sailing && (
        <SeaVoyage
          to="palm"
          onDone={() => {
            router.push({ pathname: '/palm', params: { arriving: '1' } });
            setTimeout(() => setSailing(false), 600);
          }}
        />
      )}

      <ParentGate
        visible={gateVisible}
        onCancel={() => setGateVisible(false)}
        onPass={() => {
          setGateVisible(false);
          setParentCornerVisible(true);
        }}
      />
      <ParentCornerModal
        visible={parentCornerVisible}
        onClose={() => {
          setParentCornerVisible(false);
          void loadHome();
        }}
      />
    </View>
  );
}

function HudButton({
  size,
  color,
  shade,
  emoji,
  label,
  onPress,
}: {
  size: number;
  color: string;
  shade: string;
  emoji: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={() => {
        void playEffect('tap', 0.45);
        onPress();
      }}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.hudBtn,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color, shadowColor: shade },
      ]}
    >
      <Art emoji={emoji} size={size * 0.66} />
    </TouchableOpacity>
  );
}

/** The strip of grass under the meadow, by time of day */
const GROUND = { day: '#7CC46F', sunset: '#86B866', night: '#3F6F55' } as const;

/** Stars in the night sky band (fractions of its width and height) */
const STARS = [
  { x: 0.33, y: 0.2 },
  { x: 0.4, y: 0.7 },
  { x: 0.56, y: 0.3 },
  { x: 0.62, y: 0.8 },
  { x: 0.28, y: 0.85 },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#7CC46F' },
  center: { justifyContent: 'center', alignItems: 'center' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#BDEBFF' },
  skyThing: { position: 'absolute', color: '#FFF7CC' },
  sun: { position: 'absolute', backgroundColor: '#FF8C42', borderWidth: 4, borderColor: '#FFD27A' },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, zIndex: 5 },
  hudRight: { flexDirection: 'row', alignItems: 'center' },
  plank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#B7742F',
    borderWidth: 3,
    borderColor: '#7A4A1E',
    shadowColor: '#6B3F17',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  plankText: { color: '#FFFFFF', fontWeight: '900' },
  hudBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  lockBtn: { backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  trailArea: { flex: 1 },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#1E3A8A',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  bubbleText: { flex: 1, fontWeight: '800', color: '#1E3A8A' },
});
