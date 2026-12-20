import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { VoiceButton } from '@/components/VoiceButton';
import { SpaceWorld } from '@/components/space/SpaceWorld';
import { SpaceLaunch } from '@/components/space/SpaceLaunch';
import { useLayout } from '@/lib/layout';
import { getAgeBand } from '@/lib/storage';
import { addBonusTickets } from '@/lib/tickets';
import { playEffect } from '@/lib/sfx';
import { say, stopSpeaking } from '@/lib/speech';
import { LANDING_SPOTS, bodyById, getPassport, helloFor, parkRocket, type BodyId, type SpacePassport } from '@/lib/space';
import type { AgeBand } from '@/types';

/** Tickets for a passport with every stamp */
const ALL_STAMPS_TICKETS = 30;

/**
 * Space: Kaiten's rocket flies here from camp. Tap a planet (or our Moon) to
 * fly there; Kaiten says one thing about it, then a short Planet Explorer
 * game starts. Finishing it stamps the place in the space passport.
 * Everywhere is open: the child flies wherever they're curious about.
 */
export default function SpaceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { s } = useLayout();

  const [passport, setPassport] = useState<SpacePassport | null>(null);
  const [ageBand, setAgeBand] = useState<AgeBand>('5-6');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [focused, setFocused] = useState(true);
  const [goingHome, setGoingHome] = useState(false);
  const [cheerKey, setCheerKey] = useState(0);
  const [line, setLine] = useState('');
  /** Stamps when we left for a game: a new one on return is celebrated */
  const stampsBefore = useRef<number | null>(null);
  /** The landing hello is still being said: a new tap cancels the game it leads to */
  const landing = useRef(0);
  const focusedRef = useRef(true);
  focusedRef.current = focused;

  /** Show a line in the bubble and say it (after the screen settles) */
  const tell = useCallback((text: string) => {
    setLine(text);
    setTimeout(() => {
      if (focusedRef.current) void say(text, 'chat', { interrupt: false });
    }, 500);
  }, []);

  const load = useCallback(async () => {
    const [p, age] = await Promise.all([getPassport(), getAgeBand()]);
    setAgeBand(age);
    setPassport(p);
    const before = stampsBefore.current;
    stampsBefore.current = null;
    if (before !== null && p.stamps.length > before) {
      // Back from a game with a new stamp
      setCheerKey((k) => k + 1);
      void playEffect('fanfare', 0.6);
      const name = bodyById(p.at)!.name;
      if (p.stamps.length === LANDING_SPOTS.length) {
        await addBonusTickets(ALL_STAMPS_TICKETS);
        tell(`You got every stamp! You visited the whole solar system! Here are ${ALL_STAMPS_TICKETS} bonus tickets, space explorer!`);
      } else {
        tell(`You got the ${name} stamp! Where should we fly next? Tap a planet!`);
      }
      return;
    }
    if (before !== null) {
      tell('Where should we fly next? Tap a planet!');
      return;
    }
    tell(
      p.stamps.length === 0
        ? "Whoa, we're in space! Tap a planet, and we'll fly there in our rocket!"
        : p.stamps.length === LANDING_SPOTS.length
          ? 'We visited everywhere! Fly anywhere you like!'
          : 'Back in space! Tap a planet to fly there!'
    );
  }, [tell]);

  useFocusEffect(
    useCallback(() => {
      void load();
      setFocused(true);
      return () => setFocused(false);
    }, [load])
  );

  const openGame = (b: BodyId) => {
    if (!passport) return;
    stopSpeaking();
    stampsBefore.current = passport.stamps.length;
    router.push({ pathname: '/activity', params: { activityId: 'planets', planet: b } });
  };

  const onLanded = async (b: BodyId) => {
    void parkRocket(b);
    setPassport((p) => (p ? { ...p, at: b } : p));
    const mine = ++landing.current;
    const hello = helloFor(bodyById(b)!, ageBand);
    setLine(`${hello} Let's explore!`);
    // The hello, then the game here (unless they've flown on already)
    await say(`${hello} Let's explore!`, 'praise');
    if (mine === landing.current && focusedRef.current) openGame(b);
  };

  const onSun = () => {
    landing.current++;
    void playEffect('pop', 0.5);
    const hello = helloFor(bodyById('sun')!, ageBand);
    setLine(hello);
    void say(hello, 'chat');
  };

  const flyHome = () => {
    landing.current++;
    stopSpeaking();
    setGoingHome(true);
  };

  const stamps = passport?.stamps ?? [];
  const title = useMemo(() => `⭐ ${stamps.length}/${LANDING_SPOTS.length}`, [stamps.length]);

  if (!passport) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  const btn = s(50);
  const sidePad = Math.max(12, insets.left, insets.right);

  return (
    <View style={styles.container}>
      <View style={[styles.hud, { paddingTop: insets.top + s(8), paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={flyHome}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Fly home"
          style={[styles.hudBtn, { height: btn, borderRadius: btn * 0.32, paddingHorizontal: s(12) }]}
        >
          <Text style={{ fontSize: btn * 0.42 }}>🏕️</Text>
          <Text style={[styles.hudText, { fontSize: s(16) }]}>Home</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: s(20) }]}>🚀 Space</Text>
        <View
          accessible
          accessibilityLabel={`${stamps.length} of ${LANDING_SPOTS.length} passport stamps`}
          style={[styles.passport, { height: btn, borderRadius: btn * 0.32, paddingHorizontal: s(12) }]}
        >
          <Text style={[styles.hudText, { fontSize: s(18) }]}>{title}</Text>
        </View>
      </View>

      <View style={styles.area} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && (
          <SpaceWorld
            width={box.w}
            height={box.h}
            at={passport.at}
            stamps={stamps}
            onLanded={(b) => void onLanded(b)}
            onOpen={openGame}
            onSun={onSun}
            cheerKey={cheerKey}
            active={focused && !goingHome}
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

      {goingHome && (
        <SpaceLaunch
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1026' },
  center: { justifyContent: 'center', alignItems: 'center' },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, zIndex: 5, backgroundColor: '#0B1026' },
  title: { fontWeight: '900', color: '#FFFFFF' },
  hudBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#312E81',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  hudText: { color: '#FFFFFF', fontWeight: '900' },
  passport: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B45309',
    borderWidth: 3,
    borderColor: '#FDE68A',
  },
  area: { flex: 1 },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#4F46E5',
    shadowColor: '#312E81',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  bubbleText: { flex: 1, fontWeight: '800', color: '#1E1B4B' },
});
