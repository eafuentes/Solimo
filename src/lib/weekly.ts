import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActivityId, AgeBand } from '@/types';
import { getLocalDateString } from './storage';

/**
 * A small answer log, kept on the device only: for each day, how many
 * answers were right and wrong on each island. It feeds two things:
 *
 * - the parent's weekly note (Parent Corner): questions, how many right,
 *   which days, and what the child is best at;
 * - Kaiten noticing a strength at the end of a quest ("You're getting so
 *   good at shapes!"), only when it's true this week, and not every time.
 */
const LOG_KEY = 'solimo_answerLog';
const NOTICED_KEY = 'solimo_noticed';
/** Days of log kept: this week and last week, with room to spare */
const KEEP_DAYS = 21;

type DayLog = Partial<Record<ActivityId, [number, number]>>;
type AnswerLog = Record<string, DayLog>;

async function loadLog(): Promise<AnswerLog> {
  try {
    const raw = await AsyncStorage.getItem(LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Answers come quickly: write one at a time, in order
let writing: Promise<void> = Promise.resolve();

/** One answer, right or wrong, on an island today */
export function recordAnswer(activity: ActivityId, correct: boolean, now = new Date()): Promise<void> {
  writing = writing
    .then(async () => {
      const log = await loadLog();
      const today = getLocalDateString(now);
      const day = (log[today] ??= {});
      const [r, w] = day[activity] ?? [0, 0];
      day[activity] = correct ? [r + 1, w] : [r, w + 1];
      const oldest = getLocalDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS));
      for (const d of Object.keys(log)) if (d < oldest) delete log[d];
      await AsyncStorage.setItem(LOG_KEY, JSON.stringify(log));
    })
    .catch(() => {});
  return writing;
}

/** The days from `from` (inclusive), for `count` days */
const days = (from: Date, count: number) =>
  Array.from({ length: count }, (_, i) => getLocalDateString(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)));

function tally(log: AnswerLog, dates: string[]) {
  const by: Partial<Record<ActivityId, [number, number]>> = {};
  let right = 0;
  let wrong = 0;
  const played: boolean[] = [];
  for (const d of dates) {
    const day = log[d] ?? {};
    let any = false;
    for (const [a, [r, w]] of Object.entries(day) as Array<[ActivityId, [number, number]]>) {
      const t = (by[a] ??= [0, 0]);
      t[0] += r;
      t[1] += w;
      right += r;
      wrong += w;
      if (r + w) any = true;
    }
    played.push(any);
  }
  return { by, right, wrong, played };
}

/** Enough answers on an island this week to say anything about it */
const MIN_ANSWERS = 8;

export interface WeekSummary {
  /** Monday to Sunday: played that day */
  played: boolean[];
  /** 0 = Monday */
  todayIndex: number;
  questions: number;
  right: number;
  lastWeekQuestions: number;
  /** The island with the best share of right answers (with enough answers) */
  best: ActivityId | null;
  /** The island with the most misses (with enough answers), unless it's the best */
  tricky: ActivityId | null;
}

export async function getWeekSummary(now = new Date()): Promise<WeekSummary> {
  const log = await loadLog();
  const todayIndex = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex);
  const lastMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7);
  const week = tally(log, days(monday, 7));
  const last = tally(log, days(lastMonday, 7));

  const scored = (Object.entries(week.by) as Array<[ActivityId, [number, number]]>)
    // Picture puzzles log finished pictures only, so they have no share of right answers
    .filter(([a, [r, w]]) => a !== 'pixels' && r + w >= MIN_ANSWERS)
    .map(([a, [r, w]]) => ({ a, share: r / (r + w), wrong: w, total: r + w }));
  const best = [...scored].sort((x, y) => y.share - x.share || y.total - x.total)[0];
  const tricky = [...scored].filter((x) => x.wrong >= 3 && x.a !== best?.a).sort((x, y) => x.share - y.share || y.wrong - x.wrong)[0];

  return {
    played: week.played,
    todayIndex,
    questions: week.right + week.wrong,
    right: week.right,
    lastWeekQuestions: last.right + last.wrong,
    best: best && best.share >= 0.75 ? best.a : null,
    tricky: tricky ? tricky.a : null,
  };
}

/** What each island practices, as Kaiten says it ("so good at ___") */
export function skillName(activity: ActivityId, ageBand: AgeBand): string {
  switch (activity) {
    case 'colors':
      return 'colors';
    case 'shapes':
      return 'shapes';
    case 'numbers':
      return ageBand === '3-4' ? 'counting' : 'numbers';
    case 'patterns':
      return 'patterns';
    case 'memory':
      return 'remembering';
    case 'sorting':
      return 'sorting';
    case 'logic':
      return 'thinking puzzles';
    case 'writing':
      return 'letters';
    case 'planets':
      return 'planets';
    case 'pixels':
      return 'picture puzzles';
    case 'dinos':
      return 'dinosaurs';
  }
}

/** Every line Kaiten can say about a strength (for the voice inventory) */
export const STRENGTH_LINES = [
  ...new Set(
    (['colors', 'shapes', 'numbers', 'patterns', 'memory', 'sorting', 'logic', 'writing', 'planets', 'pixels', 'dinos'] as ActivityId[]).flatMap((a) =>
      (['3-4', '5-6'] as AgeBand[]).map((b) => strengthLine(skillName(a, b)))
    )
  ),
];

export function strengthLine(skill: string): string {
  return `You're getting so good at ${skill}!`;
}

/** Days between two notices of the same strength, so it stays special */
const NOTICE_GAP_DAYS = 4;
/** A strength: most answers right over the last seven days, with enough of them */
const STRENGTH_SHARE = 0.85;
const STRENGTH_MIN = 12;

/**
 * At the end of a quest: Kaiten's line about this island, if the child has
 * really been doing well at it this past week and he hasn't said so lately.
 * Marks it said.
 */
export async function noticeStrength(activity: ActivityId, ageBand: AgeBand, now = new Date()): Promise<string | null> {
  // Picture puzzles count pictures, not answers: nothing to measure there
  if (activity === 'pixels') return null;
  await writing; // the quest's last answer is in
  const log = await loadLog();
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const [r, w] = tally(log, days(week, 7)).by[activity] ?? [0, 0];
  if (r + w < STRENGTH_MIN || r / (r + w) < STRENGTH_SHARE) return null;
  let noticed: Partial<Record<ActivityId, string>> = {};
  try {
    noticed = JSON.parse((await AsyncStorage.getItem(NOTICED_KEY)) ?? '{}') ?? {};
  } catch {
    noticed = {};
  }
  const last = noticed[activity];
  const gapStart = getLocalDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - NOTICE_GAP_DAYS));
  if (last && last > gapStart) return null;
  noticed[activity] = getLocalDateString(now);
  await AsyncStorage.setItem(NOTICED_KEY, JSON.stringify(noticed));
  return strengthLine(skillName(activity, ageBand));
}
