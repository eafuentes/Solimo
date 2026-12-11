import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { View, StyleSheet, Animated, TouchableOpacity } from 'react-native';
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
import { Crayon, PaintStroke, PictureArt, Sparkle, coloringStyles, useGlow } from './coloring/parts';
import { paintMapFor } from './coloring/geometry';
import { saveStudioArt } from '@/lib/studio';

/** Brush width (picture units; the picture is 300 wide): wider on big parts like the sky */
const brushFor = (samples: number) => Math.max(22, Math.min(40, Math.sqrt(samples * 16) / 5));
/** Painted this much of a part, it fills in by itself (a big part asks for less) */
const doneWhilePainting = (samples: number) => (samples > 1200 ? 0.45 : samples < 150 ? 0.5 : 0.6);
/** ...or this much when the finger lifts (little ones stop early; small
 *  parts made of pieces, like petals, need less of each piece) */
const doneOnLift = (samples: number) => (samples > 1200 ? 0.3 : samples < 150 ? 0.25 : 0.4);

interface ColoringGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
  /** Parts to color this quest (shorter quests for little ones) */
  questLength?: number;
  /** The whole picture is finished (or the child said so): the quest ends */
  onPictureDone?: () => void;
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
 * Pick a crayon, paint the part of the picture with a finger: the paint
 * stays inside the part it started in, and once most of it is painted the
 * whole part fills in. Each quest is one picture with a few parts to color
 * as asked (named colors for little ones, color mixing at 7–8, opposite
 * colors at 9–10). Then the child finishes the picture their own way, with
 * every crayon: the quest ends when every part has color, or when they tap
 * "I'm done!". The finished picture goes in the Coloring Studio gallery.
 *
 * Gentle by design: the part to color glows for 3–4 year olds (and after a
 * mix-up for everyone), and after two wrong colors the right crayon glows.
 */
export function ColoringGame({ ageBand, difficulty, sessionRound = 1, onCorrect, onWrong, questLength, onPictureDone }: ColoringGameProps) {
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
  const [strokes, setStrokes] = useState<PaintStroke[]>([]);
  const [finished, setFinished] = useState(false);
  const paintMap = useMemo(() => paintMapFor(picture), [picture]);

  // New picture each quest
  useEffect(() => {
    setStep(0);
    setFills({});
    setCrayon(null);
    setBusy(false);
    setStrokes([]);
    setFinished(false);
  }, [picture.id]);

  const target = regionsById[picture.quest[step % picture.quest.length]];
  const targetColor = target.color as ColorName;
  // The asked parts are done: now the rest of the picture, any way they like
  const free = step >= picture.quest.length;
  const prompt = free ? 'Now color the rest any way you like!' : promptFor(target, ageBand);

  // Pick a fresh crayon for each part; show the target glow to the youngest
  useEffect(() => {
    setCrayon(null);
    setFindHelp(false);
  }, [step]);
  const glowTarget = !free && (ageBand === '3-4' || !!picture.alwaysGlow || findHelp || answerHint.showHint);
  // Finishing the picture: the parts still white glow softly
  const blanks = free && !finished ? picture.regions.filter((r) => !fills[r.id]) : [];
  // The line around the part is the color asked for, unless working out the
  // color is the puzzle (mixes and opposites for the older ones)
  const colorNamed = !/MIXED|OPPOSITE/.test(prompt);
  const glowColor = colorNamed && !free ? CRAYONS[targetColor] : '#F59E0B';

  useEffect(() => speakQuestion(prompt), [prompt, speakQuestion]);

  // The crayon box: the right color plus others; more crayons at higher levels
  const crayons = useMemo(() => {
    if (free) return Object.keys(CRAYONS) as ColorName[];
    const count = difficulty === 1 ? 3 : difficulty === 2 ? 5 : 8;
    const all = (Object.keys(CRAYONS) as ColorName[]).filter((c) => c !== targetColor);
    const pool =
      difficulty === 1
        ? all.filter((c) => !TOO_CLOSE.some(([a, b]) => (a === c && b === targetColor) || (b === c && a === targetColor)))
        : all;
    const picked = seededShuffle(pool, sessionRound * 131 + step * 17).slice(0, count - 1);
    return seededShuffle([targetColor, ...picked], sessionRound * 7 + step);
  }, [free, difficulty, targetColor, sessionRound, step]);

  // Crayons: all in one row, sized to fit it
  const rowW = Math.min(layout.width, layout.contentMaxWidth) - layout.gutter * 2 - s(24) - 6;
  const crayonGap = s(crayons.length > 5 ? 6 : 10);
  const crayonSize = Math.min(s(44), Math.floor((rowW - crayonGap * (crayons.length - 1)) / (crayons.length * 1.2)));
  // Canvas: as big as fits with the question above and the crayons below
  // (the picture is 300×240), so nothing is ever below the fold
  const insets = useSafeAreaInsets();
  const below = crayonSize * 2.1 + crayonSize * 0.35 + s(20) + s(48) + 36; // crayons, lift, box, hint row
  const above = s(56) + 20 + s(26) * 2.6 + 16; // top bar, question (up to two lines)
  const fitH = layout.height - insets.top - insets.bottom - above - below - s(12) * 1.4 - 24 - 40;
  const canvasW = Math.round(Math.max(200, Math.min(layout.width - layout.gutter * 2 - 8, fitH * 1.25, 640)));

  const glow = useGlow(glowTarget || blanks.length > 0, step);

  const sparkle = useCallback((r: Region) => {
    setSparkleAt({ x: r.c[0], y: r.c[1], key: Date.now() });
  }, []);

  const say = (line: string) => void narrate(line, 'chat');

  // Paint so far on each part, by color (a new color starts over)
  const coverage = useRef<Record<string, { color: ColorName; covered: Set<number> }>>({});
  useEffect(() => {
    coverage.current = {};
  }, [picture.id]);

  /** The part is painted enough: fill it all in (and check it, if it was asked for) */
  const finishRegion = useCallback(
    async (r: Region, color: ColorName) => {
      setFills((f) => ({ ...f, [r.id]: CRAYONS[color] }));
      setStrokes((all) => all.filter((st) => st.region !== r.id));
      delete coverage.current[r.id];
      sparkle(r);
      if (free || r.id !== target.id) return;
      setBusy(true);
      await handleCorrectAnswer(targetColor, onCorrect, () => {
        setStep((n) => n + 1);
        setBusy(false);
      });
    },
    [target, targetColor, sparkle, handleCorrectAnswer, onCorrect]
  );

  /** The picture is done: celebrate it, keep it in the gallery, end the quest */
  const finishPicture = useCallback(
    (allColored: boolean) => {
      if (finished) return;
      setFinished(true);
      setCrayon(null);
      void saveStudioArt(picture.id, { fills, done: true });
      picture.regions.forEach((r, i) => setTimeout(() => sparkle(r), i * 120));
      void narrate(allColored ? 'You finished the whole picture! It looks so pretty!' : 'What a beautiful picture!', 'praise');
      setTimeout(() => onPictureDone?.(), 2600);
    },
    [finished, picture, fills, sparkle, onPictureDone]
  );

  // Every part has color: the picture is finished
  useEffect(() => {
    if (free && !finished && picture.regions.every((r) => fills[r.id])) finishPicture(true);
  }, [free, finished, fills, picture.regions, finishPicture]);

  /** A finger lands on a part: may it be painted? (says why not, if not) */
  const startOn = useCallback(
    async (r: Region): Promise<boolean> => {
      if (busy || finished) return false;
      if (!crayon) {
        say('Pick a crayon first!');
        triggerNudge();
        return false;
      }
      // Free coloring (the parts not asked for, and all of it at the end): any color
      if (free || !picture.quest.includes(r.id)) return true;
      if (r.id !== target.id) {
        const done = !!fills[r.id];
        say(done ? `You already colored ${r.name.toLowerCase()}! Now find ${target.name.toLowerCase()}.` : `That's ${r.name.toLowerCase()}! Find ${target.name.toLowerCase()}.`);
        setFindHelp(true);
        return false;
      }
      if (crayon === targetColor) return true;
      // Wrong crayon: a splash of it, then it washes off to try again
      setBusy(true);
      setFills((f) => ({ ...f, [r.id]: CRAYONS[crayon] }));
      answerHint.noteMiss();
      await handleWrongAnswer(crayon, onWrong, prompt);
      setFills((f) => {
        const next = { ...f };
        delete next[r.id];
        return next;
      });
      setCrayon(null);
      setBusy(false);
      return false;
    },
    [busy, finished, free, crayon, picture.quest, target, targetColor, fills, handleWrongAnswer, onWrong, prompt, answerHint, triggerNudge]
  );

  // The stroke being painted: which part, which grid samples it has covered
  const paint = useRef<{ region: Region; color: ColorName; key: number; pts: string[]; covered: Set<number>; width: number; done: boolean } | null>(null);
  const frame = useRef<number | null>(null);
  const strokeKey = useRef(0);

  const flushStroke = useCallback(() => {
    frame.current = null;
    const p = paint.current;
    if (!p) return;
    const d = p.pts.length === 1 ? `${p.pts[0]} l0.1 0` : p.pts.join(' ');
    setStrokes((all) => {
      const rest = all.filter((st) => st.key !== p.key);
      return [...rest, { key: p.key, region: p.region.id, color: CRAYONS[p.color], d, width: p.width }];
    });
  }, []);

  const toPicture = (x: number, y: number) => [x / (canvasW / 300), y / (canvasW / 300)] as const;

  const dab = useCallback(
    (px: number, py: number, first: boolean) => {
      const p = paint.current;
      if (!p || p.done) return;
      p.pts.push(`${first ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`);
      const samples = paintMap.samples[p.region.id];
      const r2 = (p.width / 2) * (p.width / 2);
      for (let k = 0; k < samples.length; k++) {
        const dx = samples[k][0] - px;
        const dy = samples[k][1] - py;
        if (dx * dx + dy * dy <= r2) p.covered.add(k);
      }
      if (frame.current == null) frame.current = requestAnimationFrame(flushStroke);
      if (p.covered.size >= samples.length * doneWhilePainting(samples.length)) {
        p.done = true;
        void finishRegion(p.region, p.color);
      }
    },
    [paintMap, flushStroke, finishRegion]
  );

  const fingerDown = useCallback(
    async (x: number, y: number) => {
      const [px, py] = toPicture(x, y);
      const id = paintMap.regionAt(px, py);
      const r = id ? regionsById[id] : null;
      paint.current = null;
      if (!r || !(await startOn(r)) || !crayon) return;
      const prev = coverage.current[r.id];
      const covered = prev && prev.color === crayon ? prev.covered : new Set<number>();
      coverage.current[r.id] = { color: crayon, covered };
      const width = brushFor(paintMap.samples[r.id].length);
      paint.current = { region: r, color: crayon, key: ++strokeKey.current, pts: [], covered, width, done: false };
      dab(px, py, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paintMap, regionsById, startOn, crayon, dab, canvasW]
  );

  const fingerMove = useCallback(
    (x: number, y: number) => {
      if (!paint.current) return;
      const [px, py] = toPicture(x, y);
      dab(px, py, false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dab, canvasW]
  );

  const fingerUp = useCallback(() => {
    const p = paint.current;
    paint.current = null;
    if (!p || p.done) return;
    const n = paintMap.samples[p.region.id].length;
    if (p.covered.size >= n * doneOnLift(n)) {
      p.done = true;
      void finishRegion(p.region, p.color);
    }
  }, [paintMap, finishRegion]);

  const brushGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .maxPointers(1)
    .onBegin((e) => void fingerDown(e.x, e.y))
    .onUpdate((e) => fingerMove(e.x, e.y))
    .onFinalize(() => fingerUp());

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
          <GestureDetector gesture={brushGesture}>
            <View collapsable={false}>
              <PictureArt
                picture={picture}
                fills={fills}
                width={canvasW}
                glowRegion={glowTarget ? target : null}
                glowRegions={blanks}
                glow={glow}
                glowColor={glowColor}
                strokes={strokes}
              />
            </View>
          </GestureDetector>
          {sparkleAt && (
            <Sparkle key={sparkleAt.key} x={6 + sparkleAt.x * sx} y={6 + sparkleAt.y * sx} size={s(30)} />
          )}
          <Text style={[styles.pictureTitle, { fontSize: s(12) }]}>
            🖍️ {picture.title} · {Math.min(step, picture.quest.length)}/{picture.quest.length}
          </Text>
        </View>

        <View style={[styles.hintRow, { height: s(48) }]}>
          <Text style={[styles.stepHint, { fontSize: s(15) }]}>
            {finished
              ? '🎉 All done!'
              : free
                ? crayon
                  ? '☝️ Paint any part you like!'
                  : '👇 Pick any crayon'
                : crayon
                  ? `☝️ Paint ${target.name.toLowerCase()} with your finger!`
                  : '👇 Pick a crayon'}
          </Text>
          {free && !finished && (
            <TouchableOpacity
              onPress={() => finishPicture(false)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="I'm done!"
              style={[styles.doneButton, { height: s(44), paddingHorizontal: s(16), borderRadius: s(22) }]}
            >
              <Text style={[styles.doneText, { fontSize: s(16) }]}>✓ I'm done!</Text>
            </TouchableOpacity>
          )}
        </View>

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
  hintRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  stepHint: { fontWeight: '900', color: '#1E293B', textAlign: 'center' },
  doneButton: {
    backgroundColor: '#22C55E',
    borderWidth: 3,
    borderColor: '#15803D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneText: { color: '#FFFFFF', fontWeight: '900' },
});

export default ColoringGame;
