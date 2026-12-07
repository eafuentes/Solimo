import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActivityId } from '@/types';
import { getTodaysActivityId } from './schedule';
import { ISLANDS } from './islandMeta';

/**
 * Today's adventure trail: three quick stops, then a treasure chest.
 *
 * Each stop is one short game that pays its tickets right away (like one
 * activity in ABCmouse), so a child earns something every couple of minutes
 * instead of after one long quest. The stops are picked so every day has:
 *  1. today's island (the weekly schedule, unchanged),
 *  2. a favorite: coloring, tracing or adding (what kids enjoy most),
 *  3. one more island, for variety.
 * Finishing all three opens the chest for a bonus.
 */
const KEY = 'solimo_dailyPath';

/** Right answers needed at a stop: short on purpose */
export const STOP_LENGTH = 3;
/** Bonus in the treasure chest */
export const CHEST_TICKETS = 15;

const FAVORITES: ActivityId[] = ['colors', 'writing', 'numbers'];

export interface DailyPath {
  date: string;
  stops: ActivityId[];
  /** Indexes of finished stops */
  done: number[];
  chestOpened: boolean;
}

function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

/** Day number, so the picks rotate day by day */
function dayIndex(d = new Date()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
}

/** The three stops for a day (pure, so it is the same all day) */
export function stopsForDay(d = new Date()): ActivityId[] {
  const first = getTodaysActivityId();
  const n = dayIndex(d);
  const favorites = FAVORITES.filter((f) => f !== first);
  const second = favorites[n % favorites.length];
  const others = ISLANDS.map((i) => i.id).filter((id) => id !== first && id !== second);
  const third = others[(n * 3) % others.length];
  return [first, second, third];
}

export async function getDailyPath(): Promise<DailyPath> {
  const today = localDate();
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as DailyPath;
      if (saved.date === today && Array.isArray(saved.stops) && saved.stops.length === 3) return saved;
    }
  } catch {
    // start a fresh trail
  }
  const fresh: DailyPath = { date: today, stops: stopsForDay(), done: [], chestOpened: false };
  await AsyncStorage.setItem(KEY, JSON.stringify(fresh)).catch(() => {});
  return fresh;
}

/** The first stop not finished yet; 3 when the trail is done */
export function currentStop(path: DailyPath): number {
  for (let i = 0; i < path.stops.length; i++) if (!path.done.includes(i)) return i;
  return path.stops.length;
}

export async function markStopDone(index: number): Promise<DailyPath> {
  const path = await getDailyPath();
  if (!path.done.includes(index)) path.done.push(index);
  await AsyncStorage.setItem(KEY, JSON.stringify(path)).catch(() => {});
  return path;
}

export async function markChestOpened(): Promise<DailyPath> {
  const path = await getDailyPath();
  path.chestOpened = true;
  await AsyncStorage.setItem(KEY, JSON.stringify(path)).catch(() => {});
  return path;
}
