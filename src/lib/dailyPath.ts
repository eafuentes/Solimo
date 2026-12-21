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

/**
 * Which trail: home (the meadow) or Palm Island, across the sea. Palm
 * Island has its own three stops each day (games not on the home trail, one
 * of them a favorite) and its own chest, with the same rewards.
 */
export type TrailId = 'home' | 'palm';
const KEYS: Record<TrailId, string> = { home: KEY, palm: 'solimo_palmPath' };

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
  /** The home trail's bonus lap: after both chests, three more games and one more chest */
  bonus?: boolean;
}

function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

/** Day number, so the picks rotate day by day */
function dayIndex(d = new Date()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
}

/** The three stops for a day (pure, so it is the same all day) */
export function stopsForDay(d = new Date(), trail: TrailId = 'home'): ActivityId[] {
  if (trail === 'palm') {
    // Different games from the home trail: a favorite first, then two more
    const home = stopsForDay(d, 'home');
    const n = dayIndex(d);
    const rest = ISLANDS.map((i) => i.id).filter((id) => !home.includes(id));
    const fav = rest.filter((id) => FAVORITES.includes(id));
    const first = fav.length ? fav[n % fav.length] : rest[0];
    const others = rest.filter((id) => id !== first);
    const second = others[n % others.length];
    const third = others.filter((id) => id !== second)[(n * 2) % Math.max(1, others.length - 1)];
    return [first, second, third];
  }
  const first = getTodaysActivityId();
  const n = dayIndex(d);
  const favorites = FAVORITES.filter((f) => f !== first);
  const second = favorites[n % favorites.length];
  const others = ISLANDS.map((i) => i.id).filter((id) => id !== first && id !== second);
  const third = others[(n * 3) % others.length];
  return [first, second, third];
}

export async function getDailyPath(trail: TrailId = 'home'): Promise<DailyPath> {
  const today = localDate();
  try {
    const raw = await AsyncStorage.getItem(KEYS[trail]);
    if (raw) {
      const saved = JSON.parse(raw) as DailyPath;
      if (saved.date === today && Array.isArray(saved.stops) && saved.stops.length === 3) return saved;
    }
  } catch {
    // start a fresh trail
  }
  const fresh: DailyPath = { date: today, stops: stopsForDay(new Date(), trail), done: [], chestOpened: false };
  await AsyncStorage.setItem(KEYS[trail], JSON.stringify(fresh)).catch(() => {});
  return fresh;
}

/** The first stop not finished yet; 3 when the trail is done */
export function currentStop(path: DailyPath): number {
  for (let i = 0; i < path.stops.length; i++) if (!path.done.includes(i)) return i;
  return path.stops.length;
}

/**
 * activityId guards a quest that ran past midnight: the trail is then a new
 * day's, and its stop at this index may be a game the child never played.
 */
/** newly: false when this stop was already done today (a replay) */
export async function markStopDone(
  index: number,
  trail: TrailId = 'home',
  activityId?: string
): Promise<{ path: DailyPath; newly: boolean }> {
  const path = await getDailyPath(trail);
  if (activityId && path.stops[index] !== activityId) return { path, newly: false };
  if (path.done.includes(index)) return { path, newly: false };
  path.done.push(index);
  await AsyncStorage.setItem(KEYS[trail], JSON.stringify(path)).catch(() => {});
  return { path, newly: true };
}

/** Opens today's chest. null when it was already open or the trail isn't done: pay out nothing */
export async function markChestOpened(trail: TrailId = 'home'): Promise<DailyPath | null> {
  const path = await getDailyPath(trail);
  if (path.chestOpened || currentStop(path) < path.stops.length) return null;
  path.chestOpened = true;
  await AsyncStorage.setItem(KEYS[trail], JSON.stringify(path)).catch(() => {});
  return path;
}

/**
 * The bonus trail's three stops: games not on today's home trail, starting
 * with a favorite (coloring, tracing or adding) when there is one free.
 */
export function bonusStopsForDay(d = new Date(), home: ActivityId[] = stopsForDay(d, 'home')): ActivityId[] {
  const n = dayIndex(d);
  const rest = ISLANDS.map((i) => i.id).filter((id) => !home.includes(id));
  const fav = rest.filter((id) => FAVORITES.includes(id));
  const first = fav.length ? fav[(n + 1) % fav.length] : rest[0];
  const others = rest.filter((id) => id !== first);
  const second = others[(n + 1) % others.length];
  const third = others.filter((id) => id !== second)[(n + 2) % Math.max(1, others.length - 1)];
  return [first, second, third];
}

/**
 * Once both chests are open, the child can keep going: the home trail turns
 * into a bonus trail with three new games and a closed chest (once a day).
 * null when that can't happen yet (or already happened today).
 */
export async function startBonusTrail(): Promise<DailyPath | null> {
  const [path, palm] = await Promise.all([getDailyPath('home'), getDailyPath('palm')]);
  if (path.bonus || !path.chestOpened || !palm.chestOpened) return null;
  const bonus: DailyPath = { date: path.date, stops: bonusStopsForDay(new Date(), path.stops), done: [], chestOpened: false, bonus: true };
  await AsyncStorage.setItem(KEYS.home, JSON.stringify(bonus)).catch(() => {});
  return bonus;
}
