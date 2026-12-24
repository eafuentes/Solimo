import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { GameScrollContainer, gameLayoutWidth } from '../GameScrollContainer';
import { useQuestionQueue } from '@/hooks/useQuestionQueue';
import { ReviewChip } from '@/components/gameplay/ReviewChip';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { VoiceButton } from '../VoiceButton';
import { AgeBand } from '../../types';
import { getSessionQuestionOrder, seededShuffle, trimOptions, useDifficultyForQuestion } from '../../lib/gameUtils';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { useGameScene } from '@/lib/gameScene';
import { estimateSpeechMs, isVoiceEnabledSync, say } from '@/lib/speech';
import { playEffect, playWrongSfx } from '@/lib/sfx';

/** One thing to learn about: a planet, a dinosaur */
export interface ExplorerOption<Id extends string> {
  id: string;
  label: string;
  /** Drawn as the thing itself */
  thing?: Id;
  emoji?: string;
  correct: boolean;
}

export interface ExplorerChoice<Id extends string> {
  kind: 'choice';
  text: string;
  options: ExplorerOption<Id>[];
  fact: string;
  sized?: boolean;
  hideNames?: boolean;
  about: Id[];
}

export interface ExplorerOrder<Id extends string> {
  kind: 'order';
  text: string;
  order: Id[];
  hint: string;
  fact: string;
  sized?: boolean;
  about: Id[];
}

export type ExplorerQuestion<Id extends string> = ExplorerChoice<Id> | ExplorerOrder<Id>;

/** What makes one explorer game different from another */
export interface ExplorerKit<Id extends string> {
  /** Review-queue activity and key prefix */
  activity: 'planets' | 'dinos';
  questions: Record<AgeBand, ExplorerQuestion<Id>[]>;
  nameOf: (id: Id) => string;
  /** Rough relative size, for "biggest" questions */
  sizeOf: (id: Id) => number;
  Art: (props: { id: Id; size: number }) => React.ReactElement;
  /** Shown before the first slot of an order question (the Sun, for "starting next to the Sun") */
  lead?: (q: ExplorerOrder<Id>, size: number) => React.ReactElement | null;
  theme: {
    background: string;
    ink: string;
    card: string;
    cardEdge: string;
    cardText: string;
    slots: string;
    slotEdge: string;
    factTitle: string;
  };
}

interface ExplorerGameProps<Id extends string> {
  kit: ExplorerKit<Id>;
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
  /** Landed or dug here: questions about it come first */
  focus?: Id;
}

/**
 * Explorer games (Planet Explorer, Dino Explorer): tap the picture, tap
 * them in order, or pick the answer, and every right answer ends with a
 * "Did you know?" fact, shown and said: the answer is the moment a child is
 * most curious about it.
 */
export function ExplorerGame<Id extends string>({ kit, ageBand, difficulty, sessionRound = 1, onCorrect, onWrong, reviews, focus }: ExplorerGameProps<Id>) {
  const [index, setIndex] = useState(0);
  const feedback = useGameFeedback();
  const { contentOpacity, speakQuestion, fadeToNextQuestion } = feedback;
  const keyOf = (q: ExplorerQuestion<Id>) => `${kit.activity}|${q.text}`;

  const ordered = useMemo(() => {
    const bank = kit.questions[ageBand];
    const order = getSessionQuestionOrder(bank.length, sessionRound).map((i) => bank[i]);
    if (!focus) return order;
    // About this one first (stable: the rest keep the session's order)
    return [...order.filter((q) => q.about.includes(focus)), ...order.filter((q) => !q.about.includes(focus))];
  }, [kit, ageBand, sessionRound, focus]);

  const { current: q, kind, reportAnswer } = useQuestionQueue<ExplorerQuestion<Id>>({
    activity: kit.activity,
    ageBand,
    questions: ordered,
    reviews,
    index,
    keyOf,
    labelOf: (x) => x.text,
  });

  useEffect(() => speakQuestion(q.text), [index, q.text, speakQuestion]);
  // Adaptive: fewer choices at difficulty 1 (locked per question)
  const qDifficulty = useDifficultyForQuestion(difficulty, index);

  const next = () =>
    fadeToNextQuestion(() => {
      setIndex((i) => i + 1);
    });

  return (
    <GameScrollContainer backgroundColor={kit.theme.background}>
      <ReviewChip kind={kind} />
      <View style={styles.header}>
        <QuestionText style={[styles.question, { color: kit.theme.ink }]}>{q.text}</QuestionText>
        <VoiceButton text={q.text} style={styles.voice} />
      </View>
      <Animated.View style={{ opacity: contentOpacity, width: '100%' }}>
        {q.kind === 'order' ? (
          <OrderRound
            key={`${index}-${q.text}`}
            kit={kit}
            q={q}
            feedback={feedback}
            reportAnswer={reportAnswer}
            onCorrect={onCorrect}
            onWrong={onWrong}
            onNext={next}
          />
        ) : (
          <ChoiceRound
            key={`${index}-${q.text}`}
            kit={kit}
            q={q}
            seed={sessionRound * 1000 + index + 7}
            difficulty={qDifficulty}
            feedback={feedback}
            reportAnswer={reportAnswer}
            onCorrect={onCorrect}
            onWrong={onWrong}
            onNext={next}
          />
        )}
      </Animated.View>
    </GameScrollContainer>
  );
}

type Feedback = ReturnType<typeof useGameFeedback>;

interface RoundProps<Id extends string> {
  kit: ExplorerKit<Id>;
  feedback: Feedback;
  reportAnswer: (correct: boolean) => void;
  onCorrect: () => void;
  onWrong: () => void;
  onNext: () => void;
}

/** After a right answer: the fact, said and shown, then the next question */
function useFact(onCorrect: () => void, onNext: () => void) {
  const [fact, setFact] = useState<string | null>(null);
  const tell = async (text: string) => {
    setFact(text);
    // Long enough to read when the voice is off
    const minShow = isVoiceEnabledSync() ? 1500 : estimateSpeechMs(text) + 800;
    await Promise.all([say(text, 'chat', { interrupt: false }), new Promise((r) => setTimeout(r, minShow))]);
    onCorrect();
    onNext();
  };
  return { fact, tell };
}

function ChoiceRound<Id extends string>({ kit, q, seed, difficulty, feedback, reportAnswer, onCorrect, onWrong, onNext }: RoundProps<Id> & { q: ExplorerChoice<Id>; seed: number; difficulty: number }) {
  const layout = useLayout();
  const { s } = layout;
  const scene = useGameScene();
  const [picked, setPicked] = useState<{ id: string; right: boolean } | null>(null);
  const { fact, tell } = useFact(onCorrect, onNext);
  const options = useMemo(() => trimOptions(seededShuffle(q.options, seed), difficulty, seed), [q, seed, difficulty]);
  const pictures = options.every((o) => o.thing);

  const press = async (o: ExplorerOption<Id>) => {
    if (picked) return;
    setPicked({ id: o.id, right: o.correct });
    reportAnswer(o.correct);
    if (o.correct) {
      await feedback.handleCorrectAnswer(o.label, () => {}, () => void tell(q.fact));
    } else {
      // "That's Mars" for a planet; a phrase answer just gets the question again
      await feedback.handleWrongAnswer(o.label, onWrong, q.text, o.thing ? undefined : `Hmm, not that one. ${q.text}`);
      setTimeout(() => setPicked(null), 200);
    }
  };

  const width = gameLayoutWidth(layout);
  // Planet cards: three across, big enough to tap anywhere on them
  const card = Math.min((width - s(16) * 2) / Math.max(options.length, 2), s(190));
  const biggest = Math.max(...options.map((o) => (o.thing ? kit.sizeOf(o.thing) : 1)));

  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      {pictures ? (
        <View style={[styles.cards, { gap: s(10) }]}>
          {options.map((o) => {
            const art = q.sized ? Math.max(card * 0.34, card * 0.78 * (kit.sizeOf(o.thing!) / biggest)) : card * 0.62;
            const state = picked?.id === o.id ? (picked.right ? styles.right : styles.wrong) : null;
            return (
              <Pressable
                key={o.id}
                onPress={() => void press(o)}
                disabled={!!picked}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                style={[styles.card, { width: card, paddingVertical: s(10), borderRadius: s(22), backgroundColor: kit.theme.card, borderColor: kit.theme.cardEdge }, state]}
              >
                <View style={{ height: card * 0.8, justifyContent: 'center', alignItems: 'center' }}>
                  <kit.Art id={o.thing!} size={Math.max(art, s(26))} />
                </View>
                <Text style={[styles.cardLabel, { fontSize: s(18), color: kit.theme.cardText }]}>{q.hideNames && !fact && picked?.id !== o.id ? '?' : o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={{ width: '100%', gap: s(12) }}>
          {options.map((o) => {
            const state = picked?.id === o.id ? (picked.right ? styles.rightTile : styles.wrongTile) : null;
            return (
              <Pressable
                key={o.id}
                onPress={() => void press(o)}
                disabled={!!picked}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                style={[
                  styles.tile,
                  { paddingVertical: s(16), minHeight: s(70), borderRadius: s(22) },
                  scene && { backgroundColor: scene.tile.face, borderColor: scene.tile.edge },
                  state,
                ]}
              >
                <Text style={{ fontSize: s(36) }}>{o.emoji}</Text>
                <Text style={[styles.tileLabel, { fontSize: s(20) }, scene && { color: scene.tile.text }]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {fact && <FactCard text={fact} kit={kit} />}
    </View>
  );
}

/** Tap the places in order: each right tap moves it up into the next slot */
function OrderRound<Id extends string>({ kit, q, feedback, reportAnswer, onCorrect, onWrong, onNext }: RoundProps<Id> & { q: ExplorerOrder<Id> }) {
  const layout = useLayout();
  const { s } = layout;
  const [placed, setPlaced] = useState<Id[]>([]);
  const [missed, setMissed] = useState(false);
  const [shake, setShake] = useState<Id | null>(null);
  const { fact, tell } = useFact(onCorrect, onNext);
  const left = useMemo(() => seededShuffle(q.order, q.text.length * 31 + 5), [q]);
  const done = placed.length === q.order.length;

  const width = gameLayoutWidth(layout);
  const lead = kit.lead?.(q, s(150));
  const slot = Math.min((width - s(12) * (q.order.length + 1)) / (q.order.length + (lead ? 0.6 : 0)), s(150));
  const biggest = Math.max(...q.order.map((b) => kit.sizeOf(b)));
  const artSize = (b: Id, box: number) => (q.sized ? Math.max(box * 0.34, box * 0.8 * (kit.sizeOf(b) / biggest)) : box * 0.62);

  const press = async (b: Id) => {
    if (done || placed.includes(b)) return;
    const want = q.order[placed.length];
    if (b === want) {
      void playEffect('pop', 0.6);
      const now = [...placed, b];
      setPlaced(now);
      if (now.length === q.order.length) {
        reportAnswer(!missed);
        await feedback.handleGenericCorrect(() => {}, () => void tell(q.fact));
      } else {
        void say(kit.nameOf(b), 'count');
      }
      return;
    }
    setMissed(true);
    setShake(b);
    setTimeout(() => setShake(null), 400);
    feedback.triggerNudge();
    void playWrongSfx();
    void say(q.hint, 'gentle');
    onWrong();
  };

  return (
    <View style={{ width: '100%', alignItems: 'center', gap: s(16) }}>
      {/* The slots, in order */}
      <View style={[styles.slots, { gap: s(8), padding: s(10), borderRadius: s(22), backgroundColor: kit.theme.slots }]}>
        {lead && <View style={{ width: slot * 0.6, alignItems: 'center' }}>{kit.lead?.(q, slot * 0.5)}</View>}
        {q.order.map((b, i) => (
          <View key={b} style={[styles.slot, { width: slot, height: slot, borderRadius: slot * 0.3, borderColor: kit.theme.slotEdge }]}>
            {placed[i] ? (
              <kit.Art id={placed[i]} size={artSize(placed[i], slot)} />
            ) : (
              <Text style={[styles.slotNumber, { fontSize: s(24), color: kit.theme.slotEdge }]}>{i + 1}</Text>
            )}
          </View>
        ))}
      </View>
      {/* The planets to tap */}
      <View style={[styles.cards, { gap: s(10) }]}>
        {left.map((b) =>
          placed.includes(b) ? null : (
            <Pressable
              key={b}
              onPress={() => void press(b)}
              accessibilityRole="button"
              accessibilityLabel={kit.nameOf(b)}
              style={[styles.card, { width: slot * 1.15, paddingVertical: s(8), borderRadius: s(20), backgroundColor: kit.theme.card, borderColor: kit.theme.cardEdge }, shake === b && styles.wrong]}
            >
              <View style={{ height: slot * 0.95, justifyContent: 'center', alignItems: 'center' }}>
                <kit.Art id={b} size={artSize(b, slot * 1.1)} />
              </View>
              <Text style={[styles.cardLabel, { fontSize: s(16), color: kit.theme.cardText }]}>{kit.nameOf(b)}</Text>
            </Pressable>
          )
        )}
      </View>
      {fact && <FactCard text={fact} kit={kit} />}
    </View>
  );
}

function FactCard<Id extends string>({ text, kit }: { text: string; kit: ExplorerKit<Id> }) {
  const { s } = useLayout();
  const pop = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <Animated.View
      style={[
        styles.fact,
        { marginTop: s(16), padding: s(14), borderRadius: s(20), opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] },
      ]}
    >
      <Text style={[styles.factTitle, { fontSize: s(15) }]}>{kit.theme.factTitle}</Text>
      <Text style={[styles.factText, { fontSize: s(19), color: kit.theme.ink }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20, width: '100%', justifyContent: 'center' },
  question: { fontSize: 28, fontWeight: '900', color: '#1E1B4B', textAlign: 'center', flex: 1, lineHeight: 36 },
  voice: { paddingVertical: 12, paddingHorizontal: 12 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  card: {
    alignItems: 'center',
    backgroundColor: '#1E1B4B',
    borderWidth: 4,
    borderBottomWidth: 9,
    borderColor: '#4338CA',
  },
  cardLabel: { color: '#FFFFFF', fontWeight: '900', marginTop: 2 },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderBottomWidth: 9,
    borderColor: '#A5B4FC',
    width: '100%',
  },
  tileLabel: { flex: 1, fontWeight: '900', color: '#1E1B4B' },
  right: { borderColor: '#16A34A', backgroundColor: '#15803D' },
  wrong: { borderColor: '#DC2626', backgroundColor: '#7F1D1D' },
  rightTile: { borderColor: '#16A34A', backgroundColor: '#DCFCE7' },
  wrongTile: { borderColor: '#DC2626', backgroundColor: '#FEE2E2' },
  slots: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(30,27,75,0.9)' },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: '#A5B4FC',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  slotNumber: { color: '#A5B4FC', fontWeight: '900' },
  fact: {
    width: '100%',
    backgroundColor: '#FFFBEB',
    borderWidth: 3,
    borderColor: '#F59E0B',
  },
  factTitle: { color: '#B45309', fontWeight: '900', marginBottom: 4 },
  factText: { color: '#1E1B4B', fontWeight: '800', lineHeight: 26 },
});
