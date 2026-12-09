import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Text } from '@/components/Text';
import { GameScrollContainer } from '../GameScrollContainer';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { VoiceButton } from '../VoiceButton';
import { AgeBand } from '../../types';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { useAnswerHint } from '@/hooks/useAnswerHint';
import { seededShuffle } from '../../lib/gameUtils';
import { useLayout } from '@/lib/layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isSpeaking, say as narrate } from '@/lib/speech';
import { CRAYONS, ColorName, MIXES, OPPOSITES, PICTURES, Region } from './coloring/pictures';
import { Crayon, PictureArt, Sparkle, coloringStyles, useGlow } from './coloring/parts';

interface ColoringGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
  /** Parts to color this quest (shorter quests for little ones) */
  questLength?: number;
}


/** Crayons too alike for a young child to be offered as the "wrong" choice */
const TOO_CLOSE: Array<[ColorName, ColorName]> = [
  ['red', 'pink'],
  ['red', 'orange'],
  ['orange', 'yellow'],
  ['purple', 'pink'],
  ['brown', 'black'],
];

/** What to ask for a region, by age: plain names, then mixes, then opposites */
function promptFor(region: Region, ageBand: AgeBand): string {
  const color = region.color as ColorName;
  if (ageBand === '9-10' && OPPOSITES[color]) {
    return `Color ${region.name} the OPPOSITE of ${OPPOSITES[color]!.toUpperCase()}!`;
  }
  if ((ageBand === '7-8' || ageBand === '9-10') && MIXES[color]) {
    const [a, b] = MIXES[color]!;
    return `Color ${region.name} with ${a.toUpperCase()} + ${b.toUpperCase()} mixed!`;
  }
  return `Color ${region.name} ${color.toUpperCase()}!`;
}

/**
 * Rainbow Meadow — a real coloring book.
 *
 * Pick a crayon, tap the part of the picture: it fills in. Each quest is
 * one picture with five parts to color as asked (named colors for little
 * ones, color mixing at 7–8, opposite colors at 9–10). The other parts are
 * free to color any way the child likes.
 *
 * Gentle by design: the part to color glows for 3–4 year olds (and after a
 * mix-up for everyone), and after two wrong colors the right crayon glows.
 */
export function ColoringGame({ ageBand, difficulty, sessionRound = 1, onCorrect, onWrong, questLength }: ColoringGameProps) {
  const layout = useLayout();
  const { s } = layout;
  const { contentOpacity, speakQuestion, handleCorrectAnswer, handleWrongAnswer, triggerNudge } = useGameFeedback();

  const fullPicture = PICTURES[(Math.max(sessionRound, 1) - 1) % PICTURES.length];
  // A shorter quest asks for fewer parts; the rest are free to color for fun
  const picture = useMemo(
    () => ({ ...fullPicture, quest: fullPicture.quest.slice(0, Math.max(1, questLength ?? fullPicture.quest.length)) }),
    [fullPicture, questLength]
  );
  const regionsById = useMemo(() => Object.fromEntries(picture.regions.map((r) => [r.id, r])), [picture]);

  const [step, setStep] = useState(0);
  const [fills, setFills] = useState<Record<string, string>>({});
  const [crayon, setCrayon] = useState<ColorName | null>(null);
  const [busy, setBusy] = useState(false);
  const [findHelp, setFindHelp] = useState(false);
  const [sparkleAt, setSparkleAt] = useState<{ x: number; y: number; key: number } | null>(null);
  const answerHint = useAnswerHint(step);

  // New picture each quest
  useEffect(() => {
    setStep(0);
    setFills({});
    setCrayon(null);
    setBusy(false);
  }, [picture.id]);

  const target = regionsById[picture.quest[step % picture.quest.length]];
  const targetColor = target.color as ColorName;
  const prompt = promptFor(target, ageBand);

  // Pick a fresh crayon for each part; show the target glow to the youngest
  useEffect(() => {
    setCrayon(null);
    setFindHelp(false);
  }, [step]);
  const glowTarget = ageBand === '3-4' || !!picture.alwaysGlow || findHelp || answerHint.showHint;

  useEffect(() => speakQuestion(prompt), [prompt, speakQuestion]);

  // The crayon box: the right color plus others; more crayons at higher levels
  const crayons = useMemo(() => {
    const count = difficulty === 1 ? 3 : difficulty === 2 ? 5 : 8;
    const all = (Object.keys(CRAYONS) as ColorName[]).filter((c) => c !== targetColor);
    const pool =
      difficulty === 1
        ? all.filter((c) => !TOO_CLOSE.some(([a, b]) => (a === c && b === targetColor) || (b === c && a === targetColor)))
        : all;
    const picked = seededShuffle(pool, sessionRound * 131 + step * 17).slice(0, count - 1);
    return seededShuffle([targetColor, ...picked], sessionRound * 7 + step);
  }, [difficulty, targetColor, sessionRound, step]);

  // Crayons: all in one row, sized to fit it
  const rowW = Math.min(layout.width, layout.contentMaxWidth) - layout.gutter * 2 - s(24) - 6;
  const crayonGap = s(crayons.length > 5 ? 6 : 10);
  const crayonSize = Math.min(s(44), Math.floor((rowW - crayonGap * (crayons.length - 1)) / (crayons.length * 1.2)));
  // Canvas: as big as fits with the question above and the crayons below
  // (the picture is 300×240), so nothing is ever below the fold
  const insets = useSafeAreaInsets();
  const below = crayonSize * 2.1 + crayonSize * 0.35 + s(20) + s(15) * 1.4 + 36; // crayons, lift, box, hint
  const above = s(56) + 20 + s(26) * 2.6 + 16; // top bar, question (up to two lines)
  const fitH = layout.height - insets.top - insets.bottom - above - below - s(12) * 1.4 - 24 - 40;
  const canvasW = Math.round(Math.max(200, Math.min(layout.width - layout.gutter * 2 - 8, fitH * 1.25, 640)));

  const glow = useGlow(glowTarget, step);

  const sparkle = useCallback((r: Region) => {
    setSparkleAt({ x: r.c[0], y: r.c[1], key: Date.now() });
  }, []);

  const say = (line: string) => void narrate(line, 'chat');

  const tapRegion = useCallback(
    async (r: Region) => {
      if (busy) return;
      if (!crayon) {
        say('Pick a crayon first!');
        triggerNudge();
        return;
      }
      const isQuest = picture.quest.includes(r.id);
      if (!isQuest) {
        // Free coloring: any color, just for fun
        setFills((f) => ({ ...f, [r.id]: CRAYONS[crayon] }));
        sparkle(r);
        return;
      }
      if (r.id !== target.id) {
        const done = !!fills[r.id];
        say(done ? `You already colored ${r.name.toLowerCase()}! Now find ${target.name.toLowerCase()}.` : `That's ${r.name.toLowerCase()}! Find ${target.name.toLowerCase()}.`);
        setFindHelp(true);
        return;
      }
      setBusy(true);
      setFills((f) => ({ ...f, [r.id]: CRAYONS[crayon] }));
      if (crayon === targetColor) {
        sparkle(r);
        await handleCorrectAnswer(targetColor, onCorrect, () => {
          setStep((n) => n + 1);
          setBusy(false);
        });
      } else {
        answerHint.noteMiss();
        await handleWrongAnswer(crayon, onWrong, prompt);
        // Wash the wrong color off so they can try again
        setFills((f) => {
          const next = { ...f };
          delete next[r.id];
          return next;
        });
        setCrayon(null);
        setBusy(false);
      }
    },
    [busy, crayon, picture.quest, target, targetColor, fills, sparkle, handleCorrectAnswer, handleWrongAnswer, onCorrect, onWrong, prompt, answerHint, triggerNudge]
  );

  const pickCrayon = (c: ColorName) => {
    if (busy) return;
    setCrayon(c);
    // Name the crayon, but never talk over the question being asked
    if (!isSpeaking()) say(c);
  };

  const sx = canvasW / 300;

  return (
    <GameScrollContainer backgroundColor="#FFF9E6" grow={false}>
      <View style={styles.headerSection}>
        <QuestionText style={styles.questionText}>{prompt}</QuestionText>
        <VoiceButton text={prompt} style={styles.voiceButton} />
      </View>

      <Animated.View style={{ opacity: contentOpacity, width: '100%', alignItems: 'center' }}>
        <View style={[coloringStyles.paper, { width: canvasW + 12, padding: 6, borderRadius: s(20) }]}>
          <PictureArt
            picture={picture}
            fills={fills}
            width={canvasW}
            onTapRegion={(r) => void tapRegion(r)}
            glowRegion={glowTarget ? target : null}
            glow={glow}
          />
          {sparkleAt && (
            <Sparkle key={sparkleAt.key} x={6 + sparkleAt.x * sx} y={6 + sparkleAt.y * sx} size={s(30)} />
          )}
          <Text style={[styles.pictureTitle, { fontSize: s(12) }]}>
            🖍️ {picture.title} · {Math.min(step, picture.quest.length)}/{picture.quest.length}
          </Text>
        </View>

        <Text style={[styles.stepHint, { fontSize: s(15) }]}>
          {crayon ? `👆 Now tap ${target.name.toLowerCase()}!` : '👇 Pick a crayon'}
        </Text>

        <View style={[coloringStyles.crayonBox, { flexWrap: 'nowrap', gap: crayonGap, paddingVertical: s(10), paddingHorizontal: s(12), borderRadius: s(18) }]}>
          {crayons.map((c) => (
            <Crayon
              key={c}
              fill={CRAYONS[c]}
              label={c}
              selected={crayon === c}
              hint={answerHint.showHint && c === targetColor}
              size={crayonSize}
              onPress={() => pickCrayon(c)}
            />
          ))}
        </View>
      </Animated.View>
    </GameScrollContainer>
  );
}

const styles = StyleSheet.create({
  headerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    width: '100%',
    justifyContent: 'center',
  },
  questionText: { fontSize: 26, fontWeight: '900', color: '#1a1a1a', textAlign: 'center', flex: 1 },
  voiceButton: { paddingVertical: 12, paddingHorizontal: 12 },
  pictureTitle: { marginTop: 4, color: '#64748B', fontWeight: '800' },
  stepHint: { marginTop: 14, marginBottom: 6, fontWeight: '900', color: '#1E293B', textAlign: 'center' },
});

export default ColoringGame;
