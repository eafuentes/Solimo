import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Easing, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { ParentCornerModal } from '@/components/ParentCornerModal';
import { ParentGate } from '@/components/ParentGate';
import { VoiceButton } from '@/components/VoiceButton';
import { AdventureTrail } from '@/components/world/AdventureTrail';
import { isOnboardingDone } from '@/lib/storage';
import { addBonusTickets, getTickets } from '@/lib/tickets';
import { countOwned, getStickerCollection, STICKERS } from '@/lib/stickers';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { CHEST_TICKETS, currentStop, getDailyPath, markChestOpened, type DailyPath } from '@/lib/dailyPath';
import { useLayout } from '@/lib/layout';
import { playEffect } from '@/lib/sfx';
import { say, stopSpeaking } from '@/lib/speech';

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

  const [isLoading, setIsLoading] = useState(true);
  const [path, setPath] = useState<DailyPath | null>(null);
  const [balance, setBalance] = useState(0);
  const [stickerCount, setStickerCount] = useState(0);
  const [gateVisible, setGateVisible] = useState(false);
  const [parentCornerVisible, setParentCornerVisible] = useState(false);
  const [trailBox, setTrailBox] = useState({ w: 0, h: 0 });
  const [burstKey, setBurstKey] = useState(0);
  const plankBump = useRef(new Animated.Value(0)).current;

  const loadHome = useCallback(async () => {
    if (!(await isOnboardingDone())) {
      router.replace('/onboarding');
      return;
    }
    const [p, tickets, stickers] = await Promise.all([getDailyPath(), getTickets(), getStickerCollection()]);
    setPath(p);
    setBalance(tickets.balance);
    setStickerCount(countOwned(stickers));
    setIsLoading(false);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      void loadHome();
      return () => stopSpeaking();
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

  // What Kaiten says, for where the child is on the trail
  const line = useMemo(() => {
    if (!path) return '';
    if (path.chestOpened) return 'You found the treasure! Come back tomorrow for a new trail. Or visit the island map!';
    if (allDone) return 'You did the whole trail! Tap the treasure chest!';
    const island = getIslandByActivityId(path.stops[next]).islandName;
    if (path.done.length === 0) return `Let's go on an adventure! Tap a stop, and I'll walk there. How about ${island}?`;
    const left = path.stops.length - path.done.length;
    return `Yay! ${left} more ${left === 1 ? 'stop' : 'stops'} to open the treasure chest!`;
  }, [path, next, allDone]);

  // Say it whenever the trail is shown or changes
  useEffect(() => {
    if (isLoading || !line) return;
    const t = setTimeout(() => void say(line, 'chat', { interrupt: false }), 700);
    return () => clearTimeout(t);
  }, [isLoading, line]);

  const openStop = (i: number) => {
    if (!path) return;
    stopSpeaking();
    router.push({ pathname: '/activity', params: { activityId: path.stops[i], stop: String(i) } });
  };

  const openChest = async () => {
    if (!path) return;
    if (path.chestOpened) {
      void say('Come back tomorrow for a new treasure!', 'chat');
      return;
    }
    if (!allDone) return;
    void playEffect('chime', 0.7);
    setBurstKey((k) => k + 1);
    const [opened, tickets] = await Promise.all([markChestOpened(), addBonusTickets(CHEST_TICKETS)]);
    setPath({ ...opened });
    setBalance(tickets.balance);
    void say(`Treasure! You found ${CHEST_TICKETS} bonus tickets!`, 'praise');
  };

  const go = (route: '/map' | '/shop' | '/stickers' | '/studio') => {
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
    <View style={styles.container}>
      {/* Sky band behind the buttons */}
      <View style={[styles.sky, { height: insets.top + btn + s(28) }]} />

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
            <Text style={{ fontSize: s(24) }}>🎟️</Text>
            <Text style={[styles.plankText, { fontSize: s(24) }]}>{balance}</Text>
          </Animated.View>
        </TouchableOpacity>
        <View style={[styles.hudRight, { gap: s(8) }]}>
          <HudButton size={btn} color="#4D96FF" shade="#1E40AF" emoji="🗺️" label="Island map" onPress={() => go('/map')} />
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
          <AdventureTrail
            width={trailBox.w}
            height={trailBox.h}
            path={path}
            onStopPress={openStop}
            onChestPress={() => void openChest()}
          />
        )}
        {burstKey > 0 && trailBox.w > 0 && (
          <ChestBurst key={burstKey} x={trailBox.w * 0.5} y={trailBox.h * 0.11} size={s(30)} />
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
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </TouchableOpacity>
  );
}

/** Tickets and sparkles bursting out of the opened chest */
function ChestBurst({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const d = size * (2.4 + Math.random() * 1.8);
        return { e: i % 3 === 0 ? '✨' : '🎟️', dx: Math.cos(a) * d, dy: Math.sin(a) * d - size };
      }),
    [size]
  );
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 30 }]}>
      {pieces.map((p, i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            left: x - size / 2,
            top: y - size / 2,
            fontSize: size,
            opacity: t.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
            ],
          }}
        >
          {p.e}
        </Animated.Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#7CC46F' },
  center: { justifyContent: 'center', alignItems: 'center' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#BDEBFF' },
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
