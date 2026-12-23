import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { VoiceButton } from '@/components/VoiceButton';
import { PalmWorld } from '@/components/world/PalmWorld';
import { SeaVoyage } from '@/components/world/SeaVoyage';
import { addBonusTickets, getTickets } from '@/lib/tickets';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { addBuildPiece, currentBuild } from '@/lib/camp';
import { CHEST_TICKETS, currentStop, getDailyPath, markChestOpened, type DailyPath } from '@/lib/dailyPath';
import { useLayout } from '@/lib/layout';
import { SKY, useTimeOfDay } from '@/lib/timeOfDay';
import { playEffect } from '@/lib/sfx';
import { say, stopSpeaking } from '@/lib/speech';
import { Art } from '@/components/art/StickerArt';

/**
 * Palm Island: the boat at home's dock sails here. A second trail each day
 * (three more games, its own chest, the same rewards), a beach to play on,
 * and the island map on a signpost. The boat here sails back home.
 */
export default function PalmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { s } = useLayout();
  const time = useTimeOfDay();
  const { arriving } = useLocalSearchParams<{ arriving?: string }>();

  const [path, setPath] = useState<DailyPath | null>(null);
  const [balance, setBalance] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [burstKey, setBurstKey] = useState(0);
  const [focused, setFocused] = useState(true);
  const [sailing, setSailing] = useState(false);

  const load = useCallback(async () => {
    const [p, t] = await Promise.all([getDailyPath('palm'), getTickets()]);
    setPath(p);
    setBalance(t.balance);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      setFocused(true);
      return () => setFocused(false);
    }, [load])
  );

  const next = path ? currentStop(path) : 0;
  const allDone = !!path && next >= path.stops.length;

  const line = useMemo(() => {
    if (!path) return '';
    if (path.chestOpened) return "You found the Palm Island treasure! Let's tap the boat and sail home!";
    if (allDone) return 'You did all the games! Follow me to the treasure chest by the volcano!';
    const island = getIslandByActivityId(path.stops[next]).islandName;
    if (path.done.length === 0) return `We made it to Palm Island! Tap a stop, and I'll walk there. How about ${island}?`;
    const left = path.stops.length - path.done.length;
    return `Yay! ${left === 1 ? 'One more game' : `${left} more games`}, and we can open the volcano treasure chest!`;
  }, [path, next, allDone]);

  useEffect(() => {
    if (!path || !line || !focused) return;
    const t = setTimeout(() => void say(line, 'chat', { interrupt: false }), 900);
    return () => clearTimeout(t);
  }, [path, line, focused]);

  const openStop = (i: number) => {
    if (!path) return;
    stopSpeaking();
    router.push({ pathname: '/activity', params: { activityId: path.stops[i], stop: String(i), trail: 'palm' } });
  };

  const chestBusy = useRef(false);
  const openChest = async () => {
    if (!path) return;
    if (path.chestOpened) {
      void say("Come back tomorrow for a new treasure! Let's sail home!", 'chat');
      return;
    }
    if (!allDone || chestBusy.current) return;
    // A double tap must not pay twice: block it now, and only pay if storage
    // agrees the chest was still closed
    chestBusy.current = true;
    const opened = await markChestOpened('palm');
    chestBusy.current = false;
    if (!opened) return;
    void playEffect('chime', 0.7);
    setBurstKey((k) => k + 1);
    const [tickets, camp] = await Promise.all([addBonusTickets(CHEST_TICKETS), addBuildPiece()]);
    setPath({ ...opened });
    setBalance(tickets.balance);
    const b = currentBuild(camp);
    void say(
      b && camp.pieces > 0
        ? `Treasure! ${CHEST_TICKETS} tickets, and a ${b.name} piece! Let's sail home and build it!`
        : `Treasure! You found ${CHEST_TICKETS} bonus tickets! Let's sail home!`,
      'praise'
    );
  };

  const go = (route: '/map' | '/shop') => {
    stopSpeaking();
    router.push(route);
  };

  const sailHome = () => {
    stopSpeaking();
    setSailing(true);
  };

  if (!path) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  const btn = s(50);
  const sidePad = Math.max(12, insets.left, insets.right);

  return (
    <View style={[styles.container, { backgroundColor: GROUND[time] }]}>
      <View pointerEvents="none" style={[styles.sky, { height: insets.top + btn + s(28), backgroundColor: SKY[time] }]} />

      <View style={[styles.hud, { paddingTop: insets.top + s(8), paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity onPress={() => go('/shop')} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`${balance} tickets. Open the shop`}>
          <View style={[styles.plank, { height: btn, paddingHorizontal: s(14), borderRadius: s(16) }]}>
            <Art emoji="🎟" size={s(34)} />
            <Text style={[styles.plankText, { fontSize: s(24) }]}>{balance}</Text>
          </View>
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: s(20) }]}>🏝️ Palm Island</Text>
        <TouchableOpacity
          onPress={() => go('/map')}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Island map"
          style={[styles.hudBtn, { width: btn, height: btn, borderRadius: btn * 0.32 }]}
        >
          <Text style={{ fontSize: btn * 0.5 }}>🗺️</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.area} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && (
          <PalmWorld
            width={box.w}
            height={box.h}
            path={path}
            onStopPress={openStop}
            onChestPress={() => void openChest()}
            onSailHome={sailHome}
            onMapPress={() => go('/map')}
            chestBurstKey={burstKey}
            active={focused && !sailing}
            arriving={arriving === '1'}
          />
        )}
      </View>

      <View
        style={[
          styles.bubble,
          { marginLeft: sidePad, marginRight: sidePad, marginBottom: insets.bottom + s(10), padding: s(12), borderRadius: s(22), gap: s(10), maxWidth: 640 },
        ]}
      >
        <VoiceButton text={line} />
        <Text style={[styles.bubbleText, { fontSize: s(17) }]}>{line}</Text>
      </View>

      {sailing && (
        <SeaVoyage
          to="home"
          onDone={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
        />
      )}
    </View>
  );
}

const GROUND = { day: '#F2D48E', sunset: '#E8C27E', night: '#6B6A5A' } as const;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2D48E' },
  center: { justifyContent: 'center', alignItems: 'center' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0 },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, zIndex: 5 },
  title: { fontWeight: '900', color: '#0F5E7A' },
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
    backgroundColor: '#38BDF8',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#0369A1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  area: { flex: 1 },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#0F5E7A',
    shadowColor: '#0F5E7A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  bubbleText: { flex: 1, fontWeight: '800', color: '#0F5E7A' },
});
