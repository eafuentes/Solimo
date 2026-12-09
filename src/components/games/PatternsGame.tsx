import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { View, StyleSheet, Animated, Pressable } from 'react-native';
import { Text } from '@/components/Text';
import { GameScrollContainer, gameLayoutWidth } from '../GameScrollContainer';
import { useQuestionQueue, correctOptionText } from '@/hooks/useQuestionQueue';
import { useAnswerHint } from '@/hooks/useAnswerHint';
import { ReviewChip } from '@/components/gameplay/ReviewChip';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { AgeBand } from '../../types';
import { VoiceButton } from '../VoiceButton';
import { createSeededRng, seededInt, seededShuffle, trimOptions, useDifficultyForQuestion } from '../../lib/gameUtils';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { SceneCanvas } from '@/components/gameplay/SceneCanvas';
import { DropZone, DropZoneLayout } from '@/components/gameplay/DropZone';
import { DraggableItem, DropResult } from '@/components/gameplay/DraggableItem';
import { useLayout } from '@/lib/layout';

/** Words for the pattern pieces, so Kaiten can read a pattern out loud */
const SAY_NAMES: Record<string, string> = {
  '🔴': 'red', '🔵': 'blue', '🟢': 'green', '🟡': 'yellow', '🟣': 'purple', '🟠': 'orange',
  '⭐': 'star', '🌙': 'moon', '🍎': 'apple', '🍌': 'banana', '🍊': 'orange', '🍋': 'lemon',
  '🐱': 'cat', '🐶': 'dog', '🐰': 'bunny', '❤️': 'red heart', '💙': 'blue heart', '💚': 'green heart',
  '⬆️': 'up', '➡️': 'right', '⬇️': 'down', '🔺': 'triangle', '🔶': 'orange diamond', '🔷': 'blue diamond',
};

/** The pieces of a pattern, in order (the ❓ at the end is the gap) */
const piecesOf = (pattern: string) =>
  pattern
    .split(/\s+/)
    .filter((t) => t && t !== '❓')
    // "5→❓" (input→output rules): the ❓ is the gap stone drawn after it
    .map((t) => (t.endsWith('❓') ? t.slice(0, -1) : t));

/**
 * Read the pattern like a chant: "Red, blue, red, blue... what comes next?"
 * Hearing the rhythm helps pre-readers more than seeing it.
 */
function spokenPattern(pattern: string, fallback: string): string {
  const pieces = piecesOf(pattern);
  const words = pieces.map((p) => SAY_NAMES[p] ?? (/^-?\d+$/.test(p) ? p : null));
  if (words.some((w) => w === null)) return fallback;
  return `${words.join(', ')}... What comes next?`;
}

interface PatternOption {
  id: string;
  label: string;
  correct: boolean;
}

interface PatternsGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  /** Questions due for spaced-repetition review, asked first */
  reviews?: unknown[];
}

interface PatternQuestion {
  text: string;
  pattern: string;
  options: PatternOption[];
}

function makePatternOptions(correct: string, distractors: string[], seed: number): PatternOption[] {
  const labels = seededShuffle([correct, ...distractors.slice(0, 2)], seed);
  return labels.map((label, index) => ({
    id: `${index + 1}`,
    label,
    correct: label === correct,
  }));
}

function buildPatternQuestions(ageBand: AgeBand, sessionRound: number): PatternQuestion[] {
  const ageSeedMap: Record<AgeBand, number> = { '3-4': 404, '5-6': 505, '7-8': 606, '9-10': 707 };
  const rng = createSeededRng(ageSeedMap[ageBand] + sessionRound * 997);
  const questions: PatternQuestion[] = [];

  if (ageBand === '3-4') {
    const emojiPairs = [
      ['🔴', '🔵'],
      ['⭐', '🌙'],
      ['🍎', '🍌'],
      ['🐱', '🐶'],
      ['❤️', '💙'],
      ['🟡', '🟢'],
    ];

    // Each pair once per session, so the same pattern never comes twice
    const order = seededShuffle(emojiPairs, seededInt(rng, 1, 99999));
    for (let i = 0; i < 6; i++) {
      const [a, b] = order[i % order.length];
      questions.push({
        text: 'What comes next?',
        pattern: `${a} ${b} ${a} ${b} ❓`,
        options: makePatternOptions(a, [b, ...seededShuffle(['🟣', '🟠', '💚'].filter((x) => x !== a && x !== b), i + sessionRound)], i + sessionRound),
      });
    }
  } else if (ageBand === '5-6') {
    const triplets = [
      ['🔴', '🔵', '🟢'],
      ['🍎', '🍊', '🍋'],
      ['⬆️', '➡️', '⬇️'],
      ['🐶', '🐱', '🐰'],
    ];

    const pairs = [
      ['🔴', '🔵'],
      ['⭐', '🌙'],
      ['🍎', '🍌'],
      ['🐱', '🐶'],
      ['🟡', '🟢'],
    ];
    const warmups = seededShuffle(pairs, seededInt(rng, 1, 99999));
    for (let i = 0; i < 6; i++) {
      // Warm up with simple AB patterns (a stop on the trail is only 3 questions)
      if (i < 2) {
        const [a, b] = warmups[i];
        questions.push({
          text: 'What comes next?',
          pattern: `${a} ${b} ${a} ${b} ${a} ❓`,
          options: makePatternOptions(b, [a, ...seededShuffle(['🟣', '🟠'], i + sessionRound * 5)], i + sessionRound * 5),
        });
        continue;
      }
      const useTriplet = rng() > 0.5;
      if (useTriplet) {
        const [a, b, c] = triplets[seededInt(rng, 0, triplets.length - 1)];
        questions.push({
          text: 'What comes next?',
          pattern: `${a} ${b} ${c} ${a} ${b} ❓`,
          options: makePatternOptions(c, seededShuffle([a, b, '🔶'], i + sessionRound * 3), i + sessionRound * 3),
        });
      } else {
        const [a, b] = seededShuffle(['🔺', '🔵', '🟡', '🟢'], seededInt(rng, 1, 9999)).slice(0, 2);
        questions.push({
          text: 'What comes next?',
          pattern: `${a} ${b} ${b} ${a} ${b} ❓`,
          options: makePatternOptions(b, [a, ...seededShuffle(['🔴', '🟣'].filter((x) => x !== a && x !== b), i + sessionRound * 7)], i + sessionRound * 7),
        });
      }
    }
  } else if (ageBand === '9-10') {
    // 4th-5th grade: geometric sequences, Fibonacci-like, input-output rules
    for (let i = 0; i < 8; i++) {
      const mode = seededInt(rng, 0, 3);
      if (mode === 0) {
        // Geometric sequence (multiply by 2 or 3)
        const multiplier = seededInt(rng, 2, 3);
        const start = seededInt(rng, 1, 4);
        const sequence = [start, start * multiplier, start * multiplier ** 2, start * multiplier ** 3];
        const correct = sequence[3] * multiplier;
        const distractors = [`${correct + multiplier}`, `${correct - 1}`, `${sequence[3] + sequence[2]}`];
        questions.push({
          text: `What number comes next?\n${sequence.join(', ')}, ?`,
          pattern: `${sequence.join('  ')}  ❓`,
          options: makePatternOptions(`${correct}`, seededShuffle(distractors, i + sessionRound * 13), i + sessionRound * 13),
        });
      } else if (mode === 1) {
        // Fibonacci-like (each number is sum of two before it)
        const a = seededInt(rng, 1, 3);
        const b = seededInt(rng, 1, 4);
        const sequence = [a, b, a + b, b + (a + b), (a + b) + (b + (a + b))];
        const correct = sequence[3] + sequence[4];
        const distractors = [`${correct + 1}`, `${correct - 2}`, `${sequence[4] * 2}`];
        questions.push({
          text: `Each number = sum of previous two.\n${sequence.join(', ')}, ?`,
          pattern: `${sequence.join('  ')}  ❓`,
          options: makePatternOptions(`${correct}`, seededShuffle(distractors, i + sessionRound * 15), i + sessionRound * 15),
        });
      } else if (mode === 2) {
        // Input-output rule (×n + c)
        const mult = seededInt(rng, 2, 4);
        const add = seededInt(rng, 0, 3);
        const inputs = [1, 2, 3, 4];
        const outputs = inputs.map((x) => x * mult + add);
        const correct = 5 * mult + add;
        const distractors = [`${correct + 1}`, `${correct - mult}`, `${correct + mult}`];
        const ruleHint = add > 0 ? `Rule: ×${mult} + ${add}` : `Rule: ×${mult}`;
        questions.push({
          text: `${ruleHint}\nInput 5 → Output ?`,
          pattern: inputs.map((x, idx) => `${x}→${outputs[idx]}`).join('  ') + '  5→❓',
          options: makePatternOptions(`${correct}`, seededShuffle(distractors, i + sessionRound * 17), i + sessionRound * 17),
        });
      } else {
        // Decreasing arithmetic sequence
        const start = seededInt(rng, 30, 60);
        const step = seededInt(rng, 3, 7);
        const sequence = [start, start - step, start - step * 2, start - step * 3];
        const correct = sequence[3] - step;
        const distractors = [`${correct + step}`, `${correct + 1}`, `${correct - step}`];
        questions.push({
          text: `What number comes next?\n${sequence.join(', ')}, ?`,
          pattern: `${sequence.join('  ')}  ❓`,
          options: makePatternOptions(`${correct}`, seededShuffle(distractors, i + sessionRound * 19), i + sessionRound * 19),
        });
      }
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const mode = seededInt(rng, 0, 2);
      if (mode < 2) {
        const start = seededInt(rng, 1, 8);
        const step = mode === 0 ? seededInt(rng, 2, 4) : seededInt(rng, 3, 6);
        const sequence = [start, start + step, start + step * 2, start + step * 3];
        const correct = sequence[3] + step;
        const distractors = [`${correct - step}`, `${correct + 1}`, `${correct + step}`];
        questions.push({
          text: `What number comes next?\n${sequence.join(', ')}, ?`,
          pattern: `${sequence.join('  ')}  ❓`,
          options: makePatternOptions(`${correct}`, seededShuffle(distractors, i + sessionRound * 9), i + sessionRound * 9),
        });
      } else {
        const [a, b, c] = seededShuffle(['🔴', '🔵', '🟢', '🟣'], seededInt(rng, 1, 9999)).slice(0, 3);
        const correct = c;
        questions.push({
          text: 'What comes next?',
          pattern: `${a} ${b} ${c} ${a} ${b} ${c} ${a} ${b} ❓`,
          options: makePatternOptions(correct, seededShuffle([a, b, '🟠', '🟡'], i + sessionRound * 11), i + sessionRound * 11),
        });
      }
    }
  }

  return questions;
}

/**
 * Patterns Game — teaches pattern recognition and prediction
 *
 * Age 3-4: Simple AB patterns with colors/emojis
 * Age 5-6: ABB & ABC patterns, what comes next
 * Age 7-8: Number sequences, growing patterns
 *
 * Pedagogical approach:
 * - Visual pattern display with large, clear symbols
 * - "What comes next?" builds prediction skills
 * - Scaffolded from simple alternation to complex sequences
 * - Multi-modal: visual + spoken patterns
 * - Difficulty-aware hints: reveals correct answer after repeated wrong attempts
 */
export const PatternsGame: React.FC<PatternsGameProps> = ({
  ageBand,
  difficulty,
  sessionRound = 1,
  onCorrect,
  onWrong,
  reviews,
}) => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const { scaleAnim, contentOpacity, speakQuestion, handleGenericCorrect, handleGenericWrong, fadeToNextQuestion } = useGameFeedback();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answerResult, setAnswerResult] = useState<'correct' | 'wrong' | null>(null);
  const [pendingOptionId, setPendingOptionId] = useState<string | null>(null);
  const [zoneLayouts, setZoneLayouts] = useState<Record<string, DropZoneLayout | undefined>>({});
  const [busy, setBusy] = useState(false);
  const answerHint = useAnswerHint(currentQuestion);
  const [stepCount, setStepCount] = useState(0);
  const questions = useMemo(() => buildPatternQuestions(ageBand, sessionRound), [ageBand, sessionRound]);

  // Keep the built order: easy patterns come first (each session's set is already different)
  const orderedQuestions = questions;
  const layout = useLayout();
  const { s: scaled } = layout;
  // Spaced repetition: due reviews first, missed questions come back later
  const { current: q, kind: questionKind, reportAnswer } = useQuestionQueue({
    activity: 'patterns',
    ageBand,
    questions: orderedQuestions,
    reviews,
    index: currentQuestion,
    keyOf: (q) => `${q.text}|${(q as { pattern?: string }).pattern ?? ''}|${(q as { visual?: string }).visual ?? ''}|${correctOptionText(q)}`,
    labelOf: (q) => `${q.pattern} → ${correctOptionText(q)}`,
  });
  // Adaptive: fewer choices at difficulty 1 (locked per question)
  const qDifficulty = useDifficultyForQuestion(difficulty, currentQuestion);
  const options = useMemo(
    () => trimOptions(q.options, qDifficulty, sessionRound * 97 + currentQuestion),
    [q.options, qDifficulty, sessionRound, currentQuestion]
  );

  useEffect(() => {
    setStepCount(0);
  }, [currentQuestion]);

  const spoken = spokenPattern(q.pattern, q.text);
  useEffect(() => {
    return speakQuestion(spoken);
  }, [currentQuestion, speakQuestion, spoken]);

  const placeStone = useCallback(
    async (option: PatternOption) => {
      if (busy || selectedId) return;
      setBusy(true);
      setSelectedId(option.id);
      setAnswerResult(option.correct ? 'correct' : 'wrong');
      reportAnswer(option.correct);
      setPendingOptionId(null);

      if (option.correct) {
        setStepCount((s) => s + 1);
        await handleGenericCorrect(onCorrect, () => {
          fadeToNextQuestion(() => {
            setSelectedId(null);
            setAnswerResult(null);
            setBusy(false);
            setCurrentQuestion((p) => p + 1);
          });
        });
      } else {
        answerHint.noteMiss();
        await handleGenericWrong(onWrong);
        setTimeout(() => {
          setSelectedId(null);
          setAnswerResult(null);
          setBusy(false);
        }, 200);
      }
    },
    [busy, selectedId, handleGenericCorrect, handleGenericWrong, onCorrect, onWrong, fadeToNextQuestion, reportAnswer]
  );

  // Stones fit the row on a phone; answers are big enough to see the colors at a glance
  // Row = pieces + the gap stone (1.25 wide) + 8pt gaps, inside the board's padding
  const pieceCount = piecesOf(q.pattern).length;
  // Inside the board: its padding (16 each side) and border (5 each side)
  const rowWidth = gameLayoutWidth(layout) - scaled(16) * 2 - 14;
  const stoneSize = Math.min(scaled(64), Math.floor((rowWidth - (pieceCount + 1) * scaled(8)) / (pieceCount + 1.25)));
  const answerSize = scaled(96);

  const handleDrop = (itemId: string, zoneId: string | null): DropResult => {
    if (zoneId !== 'stone' || busy || selectedId) return null;
    const option = options.find((o) => o.id === itemId);
    if (!option) return null;
    void placeStone(option);
    return option.correct ? 'correct' : 'wrong';
  };

  return (
    <GameScrollContainer backgroundColor="#F3E5F5">
      <ReviewChip kind={questionKind} />
      <View style={styles.headerSection}>
        <QuestionText style={styles.questionText}>{q.text}</QuestionText>
        <VoiceButton text={spoken} style={styles.voiceButton} />
      </View>

      <Animated.View style={{ opacity: contentOpacity, width: '100%', alignItems: 'center' }}>
        <SceneCanvas title="Stepping Stones — place the next stone!">
          {/* The pattern as stepping stones; the last stone is the gap to fill */}
          <View style={[styles.row, { gap: scaled(8) }]}>
            {piecesOf(q.pattern).map((piece, i) => (
              <PatternStone key={`${currentQuestion}-${i}`} piece={piece} size={stoneSize} delay={i * 110} />
            ))}
            <View style={{ width: stoneSize * 1.25, height: stoneSize * 1.45 }}>
              <DropZone
                zoneId="stone"
                label=""
                emoji="❓"
                highlight={pendingOptionId !== null}
                onLayout={(layout) => setZoneLayouts((z) => ({ ...z, stone: layout }))}
                onPress={(): DropResult => {
                  if (!pendingOptionId || busy || selectedId) return null;
                  const option = options.find((o) => o.id === pendingOptionId);
                  if (!option) return null;
                  void placeStone(option);
                  return option.correct ? 'correct' : 'wrong';
                }}
              />
            </View>
          </View>
          <Text style={[styles.walkLine, { fontSize: scaled(20) }]}>{'👣'.repeat(Math.min(stepCount, 5))}</Text>
        </SceneCanvas>

        <View style={styles.optionsContainer}>
          {options.map((option) => (
            <Animated.View key={option.id} style={{ transform: [{ scale: scaleAnim }] }}>
              <View>
                <DraggableItem
                  item={{ id: option.id, label: option.label }}
                  disabled={busy || selectedId !== null}
                  dropZones={zoneLayouts}
                  onDrop={handleDrop}
                  tapTarget="stone"
                  hint={answerHint.showHint && option.correct}
                  size={answerSize}
                />
              </View>
            </Animated.View>
          ))}
        </View>
      </Animated.View>
    </GameScrollContainer>
  );
};

/** One piece of the pattern on a stepping stone; they pop in one after another */
function PatternStone({ piece, size, delay }: { piece: string; size: number; delay: number }) {
  const pop = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
    ]).start();
  }, [pop, delay]);
  const isNumber = /^[\d→-]+$/.test(piece);
  return (
    <Animated.View
      style={[
        styles.stone,
        {
          width: size,
          height: size,
          borderRadius: size * 0.42,
          opacity: pop,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
        },
      ]}
    >
      <Text
        style={{ fontSize: isNumber ? size * 0.4 : size * 0.58, fontWeight: '900', color: '#3B0764' }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {piece}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', width: '100%' },
  stone: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5E7EB',
    borderWidth: 3,
    borderColor: '#D1D5DB',
    borderBottomWidth: 7,
    borderBottomColor: '#9CA3AF',
  },
  headerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    width: '100%',
    justifyContent: 'center',
  },
  questionText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1a1a1a',
    textAlign: 'center',
    flex: 1,
  },
  voiceButton: { paddingVertical: 12, paddingHorizontal: 12 },
  walkLine: {
    fontSize: 20,
    marginVertical: 6,
  },
  patternSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 20,
    marginBottom: 32,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  patternText: {
    fontSize: 36,
    letterSpacing: 4,
    textAlign: 'center',
  },
  optionsContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    flexWrap: 'wrap',
  },
  optionButton: {
    minWidth: 80,
    height: 80,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#CE93D8',
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  optionLabel: {
    fontSize: 36,
    fontWeight: '700',
    color: '#333',
    textAlign: 'center',
  },
  correctHighlight: {
    borderColor: '#16A34A',
    backgroundColor: '#DCFCE7',
    shadowColor: '#16A34A',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  wrongHighlight: {
    borderColor: '#DC2626',
    backgroundColor: '#FEE2E2',
    shadowColor: '#DC2626',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
});

export default PatternsGame;
