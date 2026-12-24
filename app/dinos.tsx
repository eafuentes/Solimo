import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { VoiceButton } from '@/components/VoiceButton';
import { Art } from '@/components/art/StickerArt';
import { DinoWorld } from '@/components/dinos/DinoWorld';
import { useLayout } from '@/lib/layout';
import { getAgeBand } from '@/lib/storage';
import { addBonusTickets } from '@/lib/tickets';
import { playEffect } from '@/lib/sfx';
import { say, stopSpeaking } from '@/lib/speech';
import { DINO_IDS, dinoById, dinoHello, getFossilBook, markFound, type DinoId, type FossilBook } from '@/lib/dinos';
import type { AgeBand } from '@/types';

/** Tickets for a fossil book with every bone stamp */
const ALL_STAMPS_TICKETS = 30;

/**
 * Dinosaur Valley, through the castle gate at camp. Tap a dirt pile: Kaiten
 * walks there, and tapping the dirt digs. A fossil comes out, comes to life,
 * Kaiten says what it is, and a short Dino Explorer game about it starts.
 * Finishing it puts that dinosaur's bone stamp in the fossil book.
 */
export default function DinosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { s } = useLayout();
  const { width: screenW } = useWindowDimensions();

  const [book, setBook] = useState<FossilBook | null>(null);
  const [ageBand, setAgeBand] = useState<AgeBand>('5-6');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [focused, setFocused] = useState(true);
  const [cheerKey, setCheerKey] = useState(0);
  const [line, setLine] = useState('');
  /** Stamps when we left for a game: a new one on return is celebrated */
  const stampsBefore = useRef<number | null>(null);
  const lastDino = useRef<DinoId | null>(null);
  /** The hello is still being said: walking on cancels the game it leads to */
  const talking = useRef(0);
  const focusedRef = useRef(true);
  focusedRef.current = focused;
  /** A game is opening: further taps wait until we're back */
  const opening = useRef(false);

  const tell = useCallback((text: string, delay = 500) => {
    setLine(text);
    setTimeout(() => {
      if (focusedRef.current) void say(text, 'chat', { interrupt: false });
    }, delay);
  }, []);

  const load = useCallback(async () => {
    const [b, age] = await Promise.all([getFossilBook(), getAgeBand()]);
    setAgeBand(age);
    setBook(b);
    const before = stampsBefore.current;
    stampsBefore.current = null;
    if (before !== null && b.stamps.length > before && lastDino.current) {
      setCheerKey((k) => k + 1);
      void playEffect('fanfare', 0.6);
      if (b.stamps.length === DINO_IDS.length) {
        await addBonusTickets(ALL_STAMPS_TICKETS);
        tell(`You got every bone stamp! You are a real paleontologist! Here are ${ALL_STAMPS_TICKETS} bonus tickets!`);
      } else {
        tell('Hooray! You did it! Which dirt pile should we dig next?');
      }
      return;
    }
    if (before !== null) {
      tell(b.found.length === DINO_IDS.length ? 'Which dinosaur should we visit next?' : 'Which dirt pile should we dig next?');
      return;
    }
    tell(
      b.found.length === 0
        ? "Welcome to Dinosaur Valley! Fossils are hiding under the dirt. Tap a dirt pile, and I'll walk there!"
        : b.found.length === DINO_IDS.length
          ? 'Hello again, dinosaurs! Tap one to visit it!'
          : 'Back in Dinosaur Valley! Tap a dirt pile to dig, or a dinosaur to visit!'
    );
  }, [tell]);

  useFocusEffect(
    useCallback(() => {
      opening.current = false;
      void load();
      setFocused(true);
      return () => setFocused(false);
    }, [load])
  );

  const openGame = (d: DinoId) => {
    // One game at a time: a double tap must not open two
    if (!book || opening.current) return;
    opening.current = true;
    stopSpeaking();
    stampsBefore.current = book.stamps.length;
    lastDino.current = d;
    router.push({ pathname: '/activity', params: { activityId: 'dinos', dino: d } });
  };

  /** Say what it is, then the game about it (unless they've walked on) */
  const helloThenGame = async (d: DinoId) => {
    const mine = ++talking.current;
    const text = `${dinoHello(dinoById(d)!, ageBand)} Let's learn about it!`;
    setLine(text);
    // Gone home while the fossil was coming to life: not a word on the home screen
    if (!focusedRef.current) return;
    await say(text, 'praise');
    if (mine === talking.current && focusedRef.current) openGame(d);
  };

  const onArrive = (d: DinoId, dug: boolean) => {
    talking.current++;
    if (dug) void helloThenGame(d);
    else tell("Let's dig! Tap the dirt three times!", 0);
  };

  const onFound = (d: DinoId) => {
    void markFound(d);
    setBook((b) => (b && !b.found.includes(d) ? { ...b, found: [...b.found, d] } : b));
    void helloThenGame(d);
  };

  const goHome = () => {
    talking.current++;
    stopSpeaking();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!book) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#8B5A2B" />
      </View>
    );
  }

  const btn = s(50);
  const sidePad = Math.max(12, insets.left, insets.right);

  return (
    <View style={styles.container}>
      <View style={[styles.hud, { paddingTop: insets.top + s(8), paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={goHome}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Back to camp"
          style={[styles.hudBtn, { height: btn, borderRadius: btn * 0.32, paddingHorizontal: s(12) }]}
        >
          <Art emoji="⛺" size={btn * 0.56} />
          <Text style={[styles.hudText, { fontSize: s(16) }]}>Home</Text>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(4), flexShrink: 1 }}>
          <Art emoji="🦕" size={s(34)} />
          <Text style={[styles.title, { fontSize: s(20) }]} numberOfLines={1}>
            {screenW < 520 ? 'Dino Valley' : 'Dinosaur Valley'}
          </Text>
        </View>
        <View
          accessible
          accessibilityLabel={`${book.stamps.length} of ${DINO_IDS.length} bone stamps`}
          style={[styles.stamps, { height: btn, borderRadius: btn * 0.32, paddingHorizontal: s(10), gap: s(4) }]}
        >
          <Art emoji="🦴" size={btn * 0.5} />
          <Text style={[styles.hudText, { fontSize: s(18) }]}>
            {book.stamps.length}/{DINO_IDS.length}
          </Text>
        </View>
      </View>

      <View style={styles.area} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && (
          <DinoWorld
            width={box.w}
            height={box.h}
            found={book.found}
            stamps={book.stamps}
            onArrive={onArrive}
            onFound={onFound}
            onOpen={(d) => {
              talking.current++;
              openGame(d);
            }}
            cheerKey={cheerKey}
            active={focused}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFD9A8' },
  center: { justifyContent: 'center', alignItems: 'center' },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, zIndex: 5, backgroundColor: '#FFD9A8', gap: 8 },
  title: { fontWeight: '900', color: '#4A2E17', flexShrink: 1 },
  hudBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#B45309',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#7C2D12',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  hudText: { color: '#FFFFFF', fontWeight: '900' },
  stamps: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5A2B',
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
    borderColor: '#B45309',
    shadowColor: '#7C2D12',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  bubbleText: { flex: 1, fontWeight: '800', color: '#4A2E17' },
});
