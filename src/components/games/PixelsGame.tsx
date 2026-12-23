import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { GameScrollContainer } from '../GameScrollContainer';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { VoiceButton } from '../VoiceButton';
import type { AgeBand } from '../../types';
import { getSessionQuestionOrder, useDifficultyForQuestion } from '../../lib/gameUtils';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { say } from '@/lib/speech';
import { playCorrectSfx, playEffect, playWrongSfx } from '@/lib/sfx';
import { cluesOf, hintCell, isSolvedGrid, solveByLogic } from '@/lib/nonogram';
import { PICTURES_5, PICTURES_7, PICTURES_10, colorAt, solutionOf, type PixelPicture } from '@/lib/pixelPictures';

interface PixelsGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
}

/**
 * Picture Puzzles: a grid hides a picture, square by square.
 *
 * 3–4  Glow: the squares to fill glow. Tap (or slide a finger over) them and
 *      the picture appears in its colors. Following, fine motor, naming.
 * 5–6  Copy: a little picture to copy onto the big grid. Rows, columns and
 *      counting squares: early spatial thinking.
 * 7–10 Numbers (nonograms): the numbers by each row and column say how many
 *      squares in a row are filled. Pure logic, from 5×5 up to 10×10, and
 *      every one can be solved by thinking alone (no guessing).
 *
 * Wrong squares are never a dead end: they get an ✕ (so they become a clue)
 * and the child carries on. The finished picture colors itself in a wave.
 */
type Mode = 'glow' | 'copy' | 'numbers';

const MODE: Record<AgeBand, Mode> = { '3-4': 'glow', '5-6': 'copy', '7-8': 'numbers', '9-10': 'numbers' };

/** Grid size by age and difficulty (1–3) */
function sizeFor(age: AgeBand, d: number): 5 | 7 | 10 {
  if (age === '3-4') return 5;
  if (age === '5-6') return d >= 3 ? 7 : 5;
  if (age === '7-8') return d >= 2 ? 7 : 5;
  return d >= 2 ? 10 : 7;
}

const solvable = (p: PixelPicture) => {
  const sol = solutionOf(p);
  const { rows, cols } = cluesOf(sol);
  return isSolvedGrid(solveByLogic(rows, cols));
};
const BANKS = { 5: PICTURES_5, 7: PICTURES_7, 10: PICTURES_10 } as const;
let logicBanks: Record<5 | 7 | 10, PixelPicture[]> | null = null;
/** Number puzzles use only the pictures logic alone can solve */
function bankFor(size: 5 | 7 | 10, mode: Mode): PixelPicture[] {
  if (mode !== 'numbers') return BANKS[size];
  logicBanks ??= { 5: PICTURES_5.filter(solvable), 7: PICTURES_7.filter(solvable), 10: PICTURES_10.filter(solvable) };
  return logicBanks[size];
}

const INSTRUCTIONS: Record<Mode, string> = {
  glow: 'Tap the glowing squares to make a picture!',
  copy: 'Copy the little picture! Tap the squares to make the same one.',
  numbers: 'Find the hidden picture! The numbers tell you how many squares in a row to fill.',
};
const NEXT_NUMBERS = "What's hiding here? Let's find out!";

export function PixelsGame({ ageBand, difficulty, sessionRound = 1, onCorrect, onWrong }: PixelsGameProps) {
  const mode = MODE[ageBand];
  const [index, setIndex] = useState(0);
  const feedback = useGameFeedback();
  const { contentOpacity, speakQuestion, fadeToNextQuestion } = feedback;
  // Locked per puzzle, so the grid never changes size under a finger
  const d = useDifficultyForQuestion(difficulty, index);
  const size = sizeFor(ageBand, d);
  const pic = useMemo(() => {
    const bank = bankFor(size, mode);
    const order = getSessionQuestionOrder(bank.length, sessionRound * 7 + size);
    return bank[order[index % bank.length]];
  }, [size, mode, sessionRound, index]);

  const instruction = mode === 'numbers' && index > 0 ? NEXT_NUMBERS : INSTRUCTIONS[mode];
  useEffect(() => speakQuestion(instruction), [index, instruction, speakQuestion]);

  return (
    <GameScrollContainer backgroundColor="#E0F7FA" grow={false}>
      <View style={styles.header}>
        <QuestionText style={styles.question}>{instruction}</QuestionText>
        <VoiceButton text={instruction} style={styles.voice} />
      </View>
      <Animated.View style={{ opacity: contentOpacity, width: '100%', alignItems: 'center' }}>
        <Puzzle
          key={`${index}-${pic.id}`}
          pic={pic}
          mode={mode}
          sayFacts={ageBand !== '3-4'}
          feedback={feedback}
          onCorrect={onCorrect}
          onWrong={onWrong}
          onNext={() => fadeToNextQuestion(() => setIndex((i) => i + 1))}
        />
      </Animated.View>
    </GameScrollContainer>
  );
}

type Feedback = ReturnType<typeof useGameFeedback>;

const grid = <T,>(n: number, v: T): T[][] => Array.from({ length: n }, () => new Array<T>(n).fill(v));
const haptic = (kind: 'tap' | 'wrong' | 'done') => {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') void Haptics.selectionAsync();
  else if (kind === 'wrong') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  else void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
};

/** Mark: a mistake (✕) or a square known to be empty because its line is done (•) */
type Mark = 0 | 1 | 2;

function Puzzle({
  pic,
  mode,
  sayFacts,
  feedback,
  onCorrect,
  onWrong,
  onNext,
}: {
  pic: PixelPicture;
  mode: Mode;
  sayFacts: boolean;
  feedback: Feedback;
  onCorrect: () => void;
  onWrong: () => void;
  onNext: () => void;
}) {
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const { s } = layout;
  const n = pic.rows.length;
  const solution = useMemo(() => solutionOf(pic), [pic]);
  const clues = useMemo(() => cluesOf(solution), [solution]);
  const total = useMemo(() => solution.flat().filter(Boolean).length, [solution]);

  const [filled, setFilled] = useState(() => grid(n, false));
  // A "0" line is empty from the start: dotted, so nobody has to tap it to find out
  const [marks, setMarks] = useState(() =>
    solution.map((row, r) =>
      row.map((_, c): Mark => (mode === 'numbers' && (!solution[r].some(Boolean) || !solution.some((x) => x[c])) ? 2 : 0))
    )
  );
  const [done, setDone] = useState(false);
  const [focus, setFocus] = useState<{ r: number; c: number } | null>(null);
  const [hintLine, setHintLine] = useState<{ kind: 'row' | 'col'; index: number } | null>(null);
  const [hintsLeft, setHintsLeft] = useState(3);
  // Live copies for the touch handlers (a slide fills many squares between renders)
  const filledRef = useRef(filled);
  const marksRef = useRef(marks);
  const count = useRef(0);
  const mistakes = useRef(0);
  const offeredHint = useRef(false);
  const lastSaid = useRef(0);

  const pulse = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (mode !== 'glow') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mode, pulse]);

  // ---- Sizes: the grid (and its numbers) as big as the screen allows
  const clueRows = mode === 'numbers' ? Math.max(...clues.rows.map((c) => c.length)) : 0;
  const clueCols = mode === 'numbers' ? Math.max(...clues.cols.map((c) => c.length)) : 0;
  const CLUE = 0.62; // one number's slot, in squares
  const availW = Math.min(layout.contentMaxWidth, layout.width - layout.gutter * 2) - 8;
  const modelH = mode === 'copy' ? Math.min(s(120), layout.height * 0.16) : 0;
  const availH = layout.height - insets.top - insets.bottom - s(84) - s(100) - modelH - (mode === 'numbers' ? s(64) : s(16));
  const cell = Math.floor(
    Math.min(availW / (n + CLUE * clueRows), Math.max(200, availH) / (n + CLUE * clueCols), s(n === 5 ? 70 : 56))
  );
  const clueW = Math.ceil(cell * CLUE * clueRows);
  const clueH = Math.ceil(cell * CLUE * clueCols);
  const clueFont = Math.max(11, Math.round(cell * 0.42));

  const lineDone = (g: boolean[][], kind: 'row' | 'col', i: number) =>
    kind === 'row' ? solution[i].every((f, c) => !f || g[i][c]) : solution.every((row, r) => !row[i] || g[r][i]);

  // ---- The finished picture
  const finish = useCallback(async () => {
    setDone(true);
    haptic('done');
    void playCorrectSfx();
    feedback.triggerCelebrate();
    Animated.timing(reveal, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    const started = Date.now();
    await new Promise((r) => setTimeout(r, 450));
    await say(`You did it! It's ${pic.said}!`, 'praise');
    if (sayFacts) await say(pic.fact, 'chat', { interrupt: false });
    const left = 2600 - (Date.now() - started);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    onCorrect();
    onNext();
  }, [feedback, reveal, pic, sayFacts, onCorrect, onNext]);

  const fill = (r: number, c: number) => {
    const f = filledRef.current.map((row) => [...row]);
    f[r][c] = true;
    filledRef.current = f;
    count.current += 1;
    // A finished row or column: its other squares are known to be empty
    let m = marksRef.current;
    let lines = 0;
    for (const [kind, i] of [['row', r], ['col', c]] as const) {
      if (!lineDone(f, kind, i)) continue;
      lines++;
      if (mode === 'glow') continue;
      if (m === marksRef.current) m = m.map((row) => [...row]);
      for (let k = 0; k < n; k++) {
        const [rr, cc] = kind === 'row' ? [i, k] : [k, i];
        if (!solution[rr][cc] && !m[rr][cc]) m[rr][cc] = 2;
      }
    }
    if (m !== marksRef.current) {
      marksRef.current = m;
      setMarks(m);
    }
    setFilled(f);
    haptic('tap');
    if (count.current >= total) {
      void finish();
      return;
    }
    if (lines && mode === 'numbers') void playEffect('clink', 0.25);
    else void playEffect('pop', 0.3);
  };

  const tell = (line: string, gapMs = 3500) => {
    if (Date.now() - lastSaid.current < gapMs) return;
    lastSaid.current = Date.now();
    void say(line, 'gentle');
  };

  const miss = (r: number, c: number) => {
    if (mode === 'glow') {
      tell('Tap the glowing squares!');
      return;
    }
    const m = marksRef.current.map((row) => [...row]);
    m[r][c] = 1;
    marksRef.current = m;
    setMarks(m);
    haptic('wrong');
    void playWrongSfx();
    feedback.triggerNudge();
    mistakes.current += 1;
    if (mode === 'numbers' && mistakes.current >= 3 && !offeredHint.current && hintsLeft > 0) {
      offeredHint.current = true;
      lastSaid.current = Date.now();
      void say('Stuck? Tap the light bulb for a hint!', 'gentle');
    } else {
      tell(mode === 'copy' ? 'Oops! That square stays empty. Look at the little picture!' : 'Oops! That square stays empty. Check the numbers!');
    }
    onWrong();
  };

  // ---- Touch: tap a square, or slide a finger across several
  const gridView = useRef<React.ComponentRef<typeof View>>(null);
  const rect = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const measure = () =>
    gridView.current?.measureInWindow((x, y, w, h) => {
      rect.current = { x, y, w, h };
    });
  const drag = useRef<{ last: string; stopped: boolean } | null>(null);
  const cellAt = (e: GestureResponderEvent) => {
    const { x, y, w, h } = rect.current;
    const c = Math.floor(((e.nativeEvent.pageX - x) / w) * n);
    const r = Math.floor(((e.nativeEvent.pageY - y) / h) * n);
    return r >= 0 && r < n && c >= 0 && c < n ? { r, c } : null;
  };
  const touch = (e: GestureResponderEvent, start: boolean) => {
    if (done || !drag.current || drag.current.stopped) return;
    const at = cellAt(e);
    if (!at) return;
    const key = `${at.r},${at.c}`;
    if (!start && key === drag.current.last) return;
    drag.current.last = key;
    setFocus(at);
    if (filledRef.current[at.r][at.c] || marksRef.current[at.r][at.c]) return;
    if (solution[at.r][at.c]) fill(at.r, at.c);
    else if (start || mode !== 'glow') {
      // Sliding onto a wrong square ends the slide there (little ones' slides just skip it)
      drag.current.stopped = true;
      miss(at.r, at.c);
    }
  };

  const giveHint = () => {
    if (done || hintsLeft <= 0) return;
    const h = hintCell(solution, filledRef.current, marksRef.current.map((row) => row.map((m) => m > 0)));
    if (!h) return;
    setHintsLeft((k) => k - 1);
    setHintLine(h.line ?? null);
    setFocus({ r: h.r, c: h.c });
    lastSaid.current = Date.now();
    void say(h.line ? (h.line.kind === 'row' ? 'Look at this row!' : 'Look at this column!') : "Here's one!", 'gentle');
    setTimeout(() => {
      if (!filledRef.current[h.r][h.c]) fill(h.r, h.c);
      setTimeout(() => setHintLine(null), 1800);
    }, 700);
  };

  // ---- Drawing
  const thick = n >= 10 ? 5 : 0;
  const lit = (kind: 'row' | 'col', i: number) =>
    (hintLine?.kind === kind && hintLine.index === i) || (!done && focus && (kind === 'row' ? focus.r : focus.c) === i);

  return (
    <View style={{ alignItems: 'center' }}>
      {mode === 'copy' && <Model pic={pic} size={modelH} />}
      <View style={[styles.board, { padding: Math.max(6, cell * 0.14), borderRadius: s(18) }]}>
        {mode === 'numbers' && (
          <View style={{ flexDirection: 'row', marginLeft: clueW }}>
            {clues.cols.map((clue, c) => (
              <View
                key={c}
                style={[styles.colClue, { width: cell, height: clueH }, lit('col', c) && styles.clueLit]}
              >
                {clue.map((k, i) => (
                  <Text
                    key={i}
                    style={[styles.clueText, { fontSize: clueFont, lineHeight: cell * CLUE }, lineDone(filled, 'col', c) && styles.clueDone]}
                  >
                    {k}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row' }}>
          {mode === 'numbers' && (
            <View>
              {clues.rows.map((clue, r) => (
                <View key={r} style={[styles.rowClue, { width: clueW, height: cell }, lit('row', r) && styles.clueLit]}>
                  {clue.map((k, i) => (
                    <Text
                      key={i}
                      style={[
                        styles.clueText,
                        { fontSize: clueFont, width: cell * CLUE },
                        lineDone(filled, 'row', r) && styles.clueDone,
                      ]}
                    >
                      {k}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          )}
          <View
            ref={gridView}
            onLayout={measure}
            style={[styles.grid, { width: cell * n, height: cell * n }]}
            onStartShouldSetResponder={() => !done}
            onMoveShouldSetResponder={() => !done}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => {
              measure();
              drag.current = { last: '', stopped: false };
              touch(e, true);
            }}
            onResponderMove={(e) => touch(e, false)}
            onResponderRelease={() => {
              drag.current = null;
            }}
            accessibilityLabel="Puzzle grid"
          >
            {solution.map((row, r) => (
              <View key={r} style={{ flexDirection: 'row' }}>
                {row.map((sol, c) => (
                  <Square
                    key={c}
                    size={cell}
                    color={colorAt(pic, r, c)}
                    filled={filled[r][c]}
                    mark={marks[r][c]}
                    glow={mode === 'glow' && sol && !filled[r][c]}
                    trueColors={mode !== 'numbers'}
                    done={done}
                    wave={((r + c) / (2 * (n - 1))) * 0.7}
                    reveal={reveal}
                    pulse={pulse}
                    thickRight={!!thick && c % thick === thick - 1 && c < n - 1}
                    thickBottom={!!thick && r % thick === thick - 1 && r < n - 1}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>
      {mode === 'numbers' && (
        <Pressable
          onPress={giveHint}
          disabled={done || hintsLeft <= 0}
          style={({ pressed }) => [
            styles.hint,
            { paddingVertical: s(10), paddingHorizontal: s(18), marginTop: s(12), opacity: done || hintsLeft <= 0 ? 0.4 : pressed ? 0.7 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Hint"
        >
          <Text style={[styles.hintText, { fontSize: s(17) }]}>💡 Hint {'●'.repeat(hintsLeft)}{'○'.repeat(3 - hintsLeft)}</Text>
        </Pressable>
      )}
    </View>
  );
}

const Square = memo(function Square({
  size,
  color,
  filled,
  mark,
  glow,
  trueColors,
  done,
  wave,
  reveal,
  pulse,
  thickRight,
  thickBottom,
}: {
  size: number;
  color: string | null;
  filled: boolean;
  mark: Mark;
  glow: boolean;
  trueColors: boolean;
  done: boolean;
  wave: number;
  reveal: Animated.Value;
  pulse: Animated.Value;
  thickRight: boolean;
  thickBottom: boolean;
}) {
  const pop = useRef(new Animated.Value(filled ? 1 : 0)).current;
  useEffect(() => {
    if (!filled) return;
    pop.setValue(0.4);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [filled, pop]);
  // The finished picture: a wave of color (and a little bounce) across the grid
  const bump = reveal.interpolate({ inputRange: [wave, wave + 0.12, wave + 0.3], outputRange: [1, 1.22, 1], extrapolate: 'clamp' });
  const colorIn = reveal.interpolate({ inputRange: [wave, wave + 0.25], outputRange: [0, 1], extrapolate: 'clamp' });
  const line = done ? 'transparent' : '#CBD5E1';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRightWidth: thickRight ? 2 : StyleSheet.hairlineWidth,
        borderBottomWidth: thickBottom ? 2 : StyleSheet.hairlineWidth,
        borderColor: thickRight || thickBottom ? (done ? 'transparent' : '#64748B') : line,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {glow && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { margin: 2, borderRadius: size * 0.18, backgroundColor: '#FDE68A', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.95] }) },
          ]}
        />
      )}
      {filled && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              margin: done ? 0 : 1,
              borderRadius: done ? 0 : size * 0.12,
              backgroundColor: trueColors ? color ?? '#334155' : '#334155',
              transform: [{ scale: Animated.multiply(pop, bump) }],
            },
          ]}
        >
          {!trueColors && (
            <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color ?? '#334155', opacity: colorIn }]} />
          )}
        </Animated.View>
      )}
      {!filled && mark === 1 && !done && <Text style={[styles.mark, { fontSize: size * 0.5, color: '#F87171' }]}>✕</Text>}
      {!filled && mark === 2 && !done && <View style={[styles.dot, { width: size * 0.16, height: size * 0.16, borderRadius: size }]} />}
    </View>
  );
});

/** The little picture to copy (ages 5–6) */
function Model({ pic, size }: { pic: PixelPicture; size: number }) {
  const n = pic.rows.length;
  const px = Math.floor((size - 16) / n);
  return (
    <View style={[styles.model, { padding: 8, marginBottom: 12 }]}>
      {pic.rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {[...row].map((_, c) => (
            <View
              key={c}
              style={{
                width: px,
                height: px,
                backgroundColor: colorAt(pic, r, c) ?? '#F8FAFC',
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: '#E2E8F0',
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 14, paddingHorizontal: 8 },
  question: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: '#0F172A', textAlign: 'center', flexShrink: 1 },
  voice: {},
  board: {
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#22D3EE',
    shadowColor: '#0E7490',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 0,
    elevation: 6,
  },
  grid: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  colClue: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 2, borderRadius: 6 },
  rowClue: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', paddingRight: 2, borderRadius: 6 },
  clueLit: { backgroundColor: '#CFFAFE' },
  clueText: { fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  clueDone: { color: '#A5B4C3' },
  mark: { fontWeight: '900' },
  dot: { backgroundColor: '#CBD5E1' },
  model: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#A5F3FC',
  },
  hint: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    borderWidth: 3,
    borderColor: '#FBBF24',
  },
  hintText: { fontWeight: '800', color: '#78350F' },
});
