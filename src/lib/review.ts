import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityId, AgeBand } from '@/types';

/**
 * Spaced repetition (Leitner boxes).
 *
 * A question the child misses is saved and brought back 1 day later. Each
 * time they then get it right on the first try it moves up a box and waits
 * longer (3 days, then 7). After the last box it counts as mastered and is
 * removed. Missing it again sends it back to box 1.
 *
 * Retrieval spaced over days is one of the most reliable ways to make
 * learning stick — and kids get to *feel* themselves improving at exactly
 * the things they found hard.
 */
export interface ReviewItem {
  key: string;
  activity: ActivityId;
  ageBand: AgeBand;
  /** The full question, so generated questions can be shown again exactly */
  payload: unknown;
  /** Human label for parents, e.g. "purple" or "7 + 5" */
  label: string;
  box: 1 | 2 | 3;
  due: string; // YYYY-MM-DD
  misses: number;
}

const KEY = 'solimo_review';
const MAX_ITEMS = 80;
const BOX_DAYS: Record<1 | 2 | 3, number> = { 1: 1, 2: 3, 3: 7 };

function dateString(d: Date): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

function addDays(days: number, from = new Date()): string {
  return dateString(new Date(from.getFullYear(), from.getMonth(), from.getDate() + days));
}

async function load(): Promise<ReviewItem[]> {
  try {
    const data = await AsyncStorage.getItem(KEY);
    const parsed = data ? JSON.parse(data) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function save(items: ReviewItem[]): Promise<void> {
  // Keep the most recently missed items if the list grows too long
  await AsyncStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
}

/** Questions due for review today on this island (oldest first). */
export async function getDueReviews(
  activity: ActivityId,
  ageBand: AgeBand,
  limit = 2,
  today = new Date()
): Promise<ReviewItem[]> {
  const now = dateString(today);
  const items = await load();
  return items
    .filter((i) => i.activity === activity && i.ageBand === ageBand && i.due <= now)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .slice(0, limit);
}

/** First answer to a question was wrong: (re)schedule it for tomorrow. */
export async function recordMiss(
  activity: ActivityId,
  ageBand: AgeBand,
  key: string,
  payload: unknown,
  label: string
): Promise<void> {
  const items = await load();
  const existing = items.find((i) => i.key === key && i.ageBand === ageBand);
  if (existing) {
    existing.box = 1;
    existing.due = addDays(BOX_DAYS[1]);
    existing.misses += 1;
    existing.payload = payload;
    // Move to the end so it survives trimming
    items.splice(items.indexOf(existing), 1);
    items.push(existing);
  } else {
    items.push({ key, activity, ageBand, payload, label, box: 1, due: addDays(BOX_DAYS[1]), misses: 1 });
  }
  await save(items);
}

/**
 * First answer was right. If the question was waiting for review (due),
 * promote it to the next box, or retire it once the last box is passed.
 * Returns true when this answer mastered the item.
 */
export async function recordFirstTryCorrect(key: string, ageBand: AgeBand, today = new Date()): Promise<boolean> {
  const items = await load();
  const item = items.find((i) => i.key === key && i.ageBand === ageBand);
  if (!item || item.due > dateString(today)) return false;
  if (item.box === 3) {
    await save(items.filter((i) => i !== item));
    return true;
  }
  item.box = (item.box + 1) as 2 | 3;
  item.due = addDays(BOX_DAYS[item.box], today);
  await save(items);
  return false;
}

/** For the parent view: what the child is currently practicing. */
export async function getPracticeItems(): Promise<ReviewItem[]> {
  const items = await load();
  return [...items].sort((a, b) => b.misses - a.misses);
}

export async function clearReviews(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
