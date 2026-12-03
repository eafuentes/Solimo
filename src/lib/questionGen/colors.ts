import { AgeBand } from '@/types';
import { seededShuffle } from '@/lib/gameUtils';

/**
 * Generated Colors questions: "What color is a 🍓 STRAWBERRY?"
 *
 * Linking colors to real things kids know is how color words stick, and a
 * large pool means a child sees new questions for weeks instead of
 * repeating the same dozen. Generation is deterministic, so a question
 * keeps the same text and options (and the same spaced-repetition key)
 * every time it is built.
 */

type ColorName = 'red' | 'yellow' | 'green' | 'blue' | 'orange' | 'purple' | 'brown' | 'white' | 'pink' | 'black';

const SWATCH: Record<ColorName, { emoji: string; color: string }> = {
  red: { emoji: '🔴', color: '#FF0000' },
  yellow: { emoji: '🟡', color: '#FFD700' },
  green: { emoji: '🟢', color: '#00AA00' },
  blue: { emoji: '🔵', color: '#0000FF' },
  orange: { emoji: '🟠', color: '#FF8800' },
  purple: { emoji: '🟣', color: '#AA00AA' },
  brown: { emoji: '🟤', color: '#8B4513' },
  white: { emoji: '⚪', color: '#F5F5F5' },
  pink: { emoji: '🩷', color: '#FF69B4' },
  black: { emoji: '⚫', color: '#1a1a1a' },
};

/** [emoji, name with article, color]. Only things whose color is unambiguous. */
const THINGS: Array<[string, string, ColorName]> = [
  ['🍓', 'a STRAWBERRY', 'red'],
  ['🍎', 'an APPLE', 'red'],
  ['🍒', 'a CHERRY', 'red'],
  ['🐞', 'a LADYBUG', 'red'],
  ['🍅', 'a TOMATO', 'red'],
  ['🍌', 'a BANANA', 'yellow'],
  ['🐥', 'a baby CHICK', 'yellow'],
  ['🍋', 'a LEMON', 'yellow'],
  ['🌽', 'CORN', 'yellow'],
  ['🧀', 'CHEESE', 'yellow'],
  ['🥦', 'BROCCOLI', 'green'],
  ['🐸', 'a FROG', 'green'],
  ['🥒', 'a CUCUMBER', 'green'],
  ['🍀', 'a CLOVER', 'green'],
  ['🌵', 'a CACTUS', 'green'],
  ['🐳', 'a WHALE', 'blue'],
  ['🫐', 'a BLUEBERRY', 'blue'],
  ['🍊', 'an ORANGE', 'orange'],
  ['🥕', 'a CARROT', 'orange'],
  ['🎃', 'a PUMPKIN', 'orange'],
  ['🦊', 'a FOX', 'orange'],
  ['🏀', 'a BASKETBALL', 'orange'],
  ['🍇', 'GRAPES', 'purple'],
  ['🍆', 'an EGGPLANT', 'purple'],
  ['🐻', 'a BEAR', 'brown'],
  ['🍫', 'CHOCOLATE', 'brown'],
  ['🥔', 'a POTATO', 'brown'],
  ['🌰', 'a CHESTNUT', 'brown'],
  ['☁️', 'a CLOUD', 'white'],
  ['⛄', 'a SNOWMAN', 'white'],
  ['🥛', 'MILK', 'white'],
  ['🐷', 'a PIG', 'pink'],
  ['🦩', 'a FLAMINGO', 'pink'],
  ['🌸', 'a cherry BLOSSOM', 'pink'],
  ['🎱', 'an 8-BALL', 'black'],
];

/** Colors each age band knows: younger kids get the basic eight */
const KNOWN: Record<AgeBand, ColorName[]> = {
  '3-4': ['red', 'yellow', 'green', 'blue', 'orange', 'purple', 'brown', 'white'],
  '5-6': ['red', 'yellow', 'green', 'blue', 'orange', 'purple', 'brown', 'white', 'pink', 'black'],
  '7-8': [],
  '9-10': [],
};

/** Colors too close to tell apart for a young child: never offered together */
const TOO_CLOSE: Array<[ColorName, ColorName]> = [
  ['red', 'pink'],
  ['red', 'orange'],
  ['orange', 'yellow'],
  ['purple', 'pink'],
  ['brown', 'black'],
];

function closeTo(a: ColorName, b: ColorName): boolean {
  return TOO_CLOSE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export interface GeneratedColorQuestion {
  text: string;
  target: string;
  options: Array<{ id: string; name: string; emoji: string; color: string; correct: boolean }>;
}

export function generateColorQuestions(ageBand: AgeBand): GeneratedColorQuestion[] {
  const known = KNOWN[ageBand];
  if (known.length === 0) return [];
  return THINGS.filter(([, , c]) => known.includes(c)).map(([emoji, name, answer], i) => {
    const distractors = seededShuffle(
      known.filter((c) => c !== answer && !closeTo(c, answer)),
      7919 + i * 131
    ).slice(0, 2);
    const options = [answer, ...distractors].map((c, j) => ({
      id: String(j + 1),
      name: c,
      ...SWATCH[c],
      correct: c === answer,
    }));
    return { text: `What color is ${name} ${emoji}?`, target: answer, options };
  });
}
