import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, Animated, Easing } from 'react-native';
import Svg, { Path, Rect, Polygon, G } from 'react-native-svg';
import { Text } from '@/components/Text';
import { GameScrollContainer } from '../GameScrollContainer';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { VoiceButton } from '../VoiceButton';
import { AgeBand } from '../../types';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { useAnswerHint } from '@/hooks/useAnswerHint';
import { seededShuffle } from '../../lib/gameUtils';
import { useLayout } from '@/lib/layout';
import { isSpeaking, say as narrate } from '@/lib/speech';
import { CRAYONS, ColorName, MIXES, OPPOSITES, PICTURES, Region } from './coloring/pictures';

interface ColoringGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
}

const BLANK = '#FFFFFF';
const OUTLINE = '#1F2937';
const AnimatedPath = Animated.createAnimatedComponent(Path);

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
export function ColoringGame({ ageBand, difficulty, sessionRound = 1, onCorrect, onWrong }: ColoringGameProps) {
  const layout = useLayout();
  const { s } = layout;
  const { contentOpacity, speakQuestion, handleCorrectAnswer, handleWrongAnswer, triggerNudge } = useGameFeedback();

  const picture = PICTURES[(Math.max(sessionRound, 1) - 1) % PICTURES.length];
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

  // Canvas size: as big as fits
  const canvasW = Math.round(Math.min(layout.width - layout.gutter * 2 - 8, layout.height * 0.62, 640));
  const canvasH = Math.round((canvasW * 240) / 300);

  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!glowTarget) {
      glow.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0.2, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glowTarget, glow, step]);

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
    <GameScrollContainer backgroundColor="#FFF9E6">
      <View style={styles.headerSection}>
        <QuestionText style={styles.questionText}>{prompt}</QuestionText>
        <VoiceButton text={prompt} style={styles.voiceButton} />
      </View>

      <Animated.View style={{ opacity: contentOpacity, width: '100%', alignItems: 'center' }}>
        <View style={[styles.paper, { width: canvasW + 12, padding: 6, borderRadius: s(20) }]}>
          <Svg width={canvasW} height={canvasH} viewBox="0 0 300 240">
            <G>
              {picture.regions.map((r) => (
                <Path
                  key={r.id}
                  d={r.d}
                  fill={fills[r.id] ?? BLANK}
                  stroke={OUTLINE}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  onPress={() => void tapRegion(r)}
                />
              ))}
              {glowTarget && (
                <AnimatedPath
                  d={target.d}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth={6}
                  strokeLinejoin="round"
                  strokeOpacity={glow as unknown as number}
                  pointerEvents="none"
                />
              )}
            </G>
          </Svg>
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

        <View style={[styles.crayonBox, { gap: s(10), paddingVertical: s(10), paddingHorizontal: s(12), borderRadius: s(18) }]}>
          {crayons.map((c) => (
            <Crayon
              key={c}
              color={c}
              selected={crayon === c}
              hint={answerHint.showHint && c === targetColor}
              size={s(crayons.length > 5 ? 36 : 44)}
              onPress={() => pickCrayon(c)}
            />
          ))}
        </View>
      </Animated.View>
    </GameScrollContainer>
  );
}

/** A crayon you can pick up: lifts when selected, glows when it's the hint */
function Crayon({
  color,
  selected,
  hint,
  size,
  onPress,
}: {
  color: ColorName;
  selected: boolean;
  hint: boolean;
  size: number;
  onPress: () => void;
}) {
  const lift = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: selected ? 1 : 0, friction: 5, useNativeDriver: true }).start();
  }, [selected, lift]);

  useEffect(() => {
    if (!hint) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 550, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [hint, pulse]);

  const fill = CRAYONS[color];
  const w = size;
  const h = size * 2.1;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${color} crayon`} hitSlop={4}>
      <Animated.View
        style={{
          alignItems: 'center',
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.35] }) },
            { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        }}
      >
        <View style={[selected && styles.crayonSelected, hint && styles.crayonHint, { borderRadius: 10, padding: 2 }]}>
          <Svg width={w} height={h} viewBox="0 0 40 84">
            <Polygon points="20,0 8,22 32,22" fill={fill} stroke={OUTLINE} strokeWidth={1.5} />
            <Rect x={8} y={22} width={24} height={60} rx={4} fill={fill} stroke={OUTLINE} strokeWidth={1.5} />
            <Rect x={8} y={36} width={24} height={20} fill="rgba(255,255,255,0.35)" />
          </Svg>
        </View>
        <Text style={[styles.crayonLabel, { fontSize: Math.max(10, size * 0.27) }, selected && styles.crayonLabelOn]}>
          {color}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** A burst of sparkles where a part was just colored */
function Sparkle({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        fontSize: size,
        opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
        transform: [
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.6] }) },
        ],
      }}
    >
      ✨
    </Animated.Text>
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
  paper: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  pictureTitle: { marginTop: 4, color: '#64748B', fontWeight: '800' },
  stepHint: { marginTop: 14, marginBottom: 6, fontWeight: '900', color: '#1E293B', textAlign: 'center' },
  crayonBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-end',
    backgroundColor: '#FDE68A',
    borderWidth: 3,
    borderColor: '#F59E0B',
    marginTop: 6,
  },
  crayonSelected: { backgroundColor: 'rgba(255,255,255,0.9)' },
  crayonHint: { borderWidth: 3, borderColor: '#F59E0B', backgroundColor: 'rgba(255,255,255,0.7)' },
  crayonLabel: { marginTop: 2, fontWeight: '800', color: '#78350F', textTransform: 'uppercase' },
  crayonLabelOn: { color: '#1D4ED8' },
});

export default ColoringGame;
