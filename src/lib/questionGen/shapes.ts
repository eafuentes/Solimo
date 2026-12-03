import { AgeBand } from '@/types';
import { seededShuffle } from '@/lib/gameUtils';

/**
 * Generated Shapes questions: "What shape is a PIZZA slice 🍕?"
 *
 * Finding shapes in everyday things is how young kids move from naming a
 * drawn shape to seeing shapes in the world around them. Deterministic, so
 * each question keeps the same options and spaced-repetition key.
 */

type ShapeName = 'circle' | 'square' | 'triangle' | 'star' | 'rectangle' | 'oval' | 'diamond';

const EMOJI: Record<ShapeName, string> = {
  circle: '⭕',
  square: '🟦',
  triangle: '🔺',
  star: '⭐',
  rectangle: '🟧',
  oval: '🥚',
  diamond: '💎',
};

/** [emoji, name with article, shape]. Only clear, everyday examples whose name doesn't give the answer away. */
const THINGS: Array<[string, string, ShapeName]> = [
  ['🍩', 'a DONUT', 'circle'],
  ['⚽', 'a soccer BALL', 'circle'],
  ['🍪', 'a COOKIE', 'circle'],
  ['🕐', 'a CLOCK', 'circle'],
  ['🌕', 'the full MOON', 'circle'],
  ['🛞', 'a WHEEL', 'circle'],
  ['🧇', 'a WAFFLE', 'square'],
  ['🎲', 'the side of a DICE', 'square'],
  ['🪟', 'a WINDOW', 'square'],
  ['🍕', 'a PIZZA slice', 'triangle'],
  ['⛺', 'a TENT', 'triangle'],
  ['🍉', 'a WATERMELON slice', 'triangle'],
  ['⛰️', 'a MOUNTAIN', 'triangle'],
  ['🚪', 'a DOOR', 'rectangle'],
  ['📱', 'a PHONE', 'rectangle'],
  ['🍫', 'a CHOCOLATE bar', 'rectangle'],
  ['💵', 'a DOLLAR bill', 'rectangle'],
  ['🏉', 'a RUGBY ball', 'oval'],
  ['🥚', 'an EGG', 'oval'],
  ['🪁', 'a KITE', 'diamond'],
];

const KNOWN: Record<AgeBand, ShapeName[]> = {
  '3-4': ['circle', 'square', 'triangle', 'star'],
  '5-6': ['circle', 'square', 'triangle', 'star', 'rectangle', 'oval', 'diamond'],
  '7-8': [],
  '9-10': [],
};

/** Shapes too alike to offer together as wrong/right answers */
const TOO_CLOSE: Array<[ShapeName, ShapeName]> = [
  ['square', 'rectangle'],
  ['circle', 'oval'],
  ['square', 'diamond'],
];

function closeTo(a: ShapeName, b: ShapeName): boolean {
  return TOO_CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export interface GeneratedShapeQuestion {
  text: string;
  shape: string;
  /** The everyday thing, shown big instead of the shape (which would give it away) */
  picture: string;
  options: Array<{ id: string; name: string; emoji: string; correct: boolean }>;
}

export function generateShapeQuestions(ageBand: AgeBand): GeneratedShapeQuestion[] {
  const known = KNOWN[ageBand];
  if (known.length === 0) return [];
  return THINGS.filter(([, , sh]) => known.includes(sh)).map(([emoji, name, answer], i) => {
    const distractors = seededShuffle(
      known.filter((sh) => sh !== answer && !closeTo(sh, answer)),
      6007 + i * 173
    ).slice(0, 2);
    const options = [answer, ...distractors].map((sh, j) => ({
      id: String(j + 1),
      name: sh,
      emoji: EMOJI[sh],
      correct: sh === answer,
    }));
    return { text: `What shape is ${name}?`, shape: answer, picture: emoji, options };
  });
}
