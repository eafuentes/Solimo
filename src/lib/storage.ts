import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityId, AgeBand, Difficulty } from '../types';
import { setVoiceEnabledCache } from './speech';

const KEYS = {
  AGE_BAND: 'solimo_ageBand',
  SOUND_ENABLED: 'solimo_soundEnabled',
  VOICE_ENABLED: 'solimo_voiceEnabled',
  COMPLETED_DATE: 'solimo_completedDate',
  ACTIVITY_LEVELS: 'solimo_activityLevels',
  STREAK_COUNT: 'solimo_streakCount',
  STREAK_LAST_DATE: 'solimo_streakLastDate',
  ONBOARDING_DONE: 'solimo_onboardingDone',
  SESSION_COUNTERS: 'solimo_sessionCounters',
  BEST_RESULTS: 'solimo_bestResults',
  ISLAND_FLAGS: 'solimo_islandFlags',
  PLAY_DAYS: 'solimo_playDays',
};

export interface LocalBestResult {
  bestAccuracy: number;
  fastestTimeSec: number | null;
  plays: number;
  lastPlayedAt: string;
}

function getSessionKey(activityId: string, ageBand: AgeBand): string {
  return `${activityId}:${ageBand}`;
}

function getResultKey(activityId: string, ageBand: AgeBand): string {
  return `${activityId}:${ageBand}`;
}

/**
 * Get saved age band (default: '3-4')
 */
export async function getAgeBand(): Promise<AgeBand> {
  const value = await AsyncStorage.getItem(KEYS.AGE_BAND);
  return (value as AgeBand) || '3-4';
}

export async function setAgeBand(ageBand: AgeBand): Promise<void> {
  await AsyncStorage.setItem(KEYS.AGE_BAND, ageBand);
}

/**
 * Get sound enabled state (default: true)
 */
export async function isSoundEnabled(): Promise<boolean> {
  const value = await AsyncStorage.getItem(KEYS.SOUND_ENABLED);
  return value === null ? true : value === 'true';
}

export async function setSoundEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(KEYS.SOUND_ENABLED, enabled.toString());
}

/**
 * Voice narration (spoken questions, praise, hints). Default: on.
 * Separate from sound effects so a parent can keep one without the other.
 */
export async function isVoiceEnabled(): Promise<boolean> {
  const value = await AsyncStorage.getItem(KEYS.VOICE_ENABLED);
  const enabled = value === null ? true : value === 'true';
  setVoiceEnabledCache(enabled);
  return enabled;
}

export async function setVoiceEnabled(enabled: boolean): Promise<void> {
  setVoiceEnabledCache(enabled);
  await AsyncStorage.setItem(KEYS.VOICE_ENABLED, enabled.toString());
}

/**
 * Get today's completed date (YYYY-MM-DD)
 */
export async function getCompletedDate(): Promise<string | null> {
  return await AsyncStorage.getItem(KEYS.COMPLETED_DATE);
}

export async function setCompletedDate(date: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.COMPLETED_DATE, date);
}

/**
 * Get local date string (YYYY-MM-DD) to avoid UTC day shift
 */
export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Check if activity was completed today (local date)
 * Auto-clears if completion date is from a past day
 */
export async function isCompletedToday(): Promise<boolean> {
  const completedDate = await getCompletedDate();
  if (!completedDate) return false;

  const today = getLocalDateString();

  // If the stored date is NOT today, clear it and return false
  if (completedDate !== today) {
    await clearTodaysCompletion();
    return false;
  }

  return true;
}

/**
 * Mark activity as completed today (local date)
 */
export async function markCompletedToday(): Promise<void> {
  const today = getLocalDateString();
  await setCompletedDate(today);
  await recordPlayDay(today);
}

/** Remember which days had a finished quest (last ~5 weeks). */
async function recordPlayDay(day: string): Promise<void> {
  const data = await AsyncStorage.getItem(KEYS.PLAY_DAYS);
  let days: string[] = [];
  try {
    days = data ? (JSON.parse(data) as string[]) : [];
  } catch {
    days = [];
  }
  if (!days.includes(day)) days.push(day);
  await AsyncStorage.setItem(KEYS.PLAY_DAYS, JSON.stringify(days.slice(-35)));
}

/**
 * Days explored in the current week, Monday → Sunday.
 *
 * Shown instead of a consecutive-day streak: a missed day never wipes
 * progress (loss of a streak is upsetting for young kids), and every
 * Monday starts a fresh, reachable goal.
 */
export async function getWeekExploredDays(now = new Date()): Promise<boolean[]> {
  const data = await AsyncStorage.getItem(KEYS.PLAY_DAYS);
  let days: string[] = [];
  try {
    days = data ? (JSON.parse(data) as string[]) : [];
  } catch {
    days = [];
  }
  const set = new Set(days);
  const mondayOffset = (now.getDay() + 6) % 7; // 0 = Monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset + i);
    return set.has(getLocalDateString(d));
  });
}

/**
 * Clear today's completion (for testing or manual reset)
 */
export async function clearTodaysCompletion(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.COMPLETED_DATE);
}

/**
 * Get difficulty level for an activity.
 * First time on an activity: 3–4 year olds start at level 1 (two choices),
 * older kids at level 2 so the first questions aren't too easy.
 */
export async function getDifficultyLevel(activityId: string, ageBand?: AgeBand): Promise<Difficulty> {
  const data = await AsyncStorage.getItem(KEYS.ACTIVITY_LEVELS);
  const levels = data ? JSON.parse(data) : {};
  const startLevel: Difficulty = !ageBand || ageBand === '3-4' ? 1 : 2;
  return (levels[activityId] || startLevel) as Difficulty;
}

/**
 * Set difficulty level for an activity
 */
export async function setDifficultyLevel(
  activityId: string,
  difficulty: Difficulty
): Promise<void> {
  const data = await AsyncStorage.getItem(KEYS.ACTIVITY_LEVELS);
  const levels = data ? JSON.parse(data) : {};
  levels[activityId] = difficulty;
  await AsyncStorage.setItem(KEYS.ACTIVITY_LEVELS, JSON.stringify(levels));
}

/**
 * Reset all progress (used in parent corner)
 */
export async function resetProgress(): Promise<void> {
  // Settings (age, sound, voice, onboarding) are kept; all progress is cleared.
  await AsyncStorage.multiRemove([
    KEYS.COMPLETED_DATE,
    KEYS.ACTIVITY_LEVELS,
    KEYS.STREAK_COUNT,
    KEYS.STREAK_LAST_DATE,
    KEYS.ISLAND_FLAGS,
    KEYS.BEST_RESULTS,
    KEYS.SESSION_COUNTERS,
    KEYS.PLAY_DAYS,
    'solimo_stickers', // sticker collection (src/lib/stickers.ts)
    'solimo_review', // spaced-repetition queue (src/lib/review.ts)
    'solimo_studio', // Coloring Studio artwork (src/lib/studio.ts)
    'solimo_tickets', // tickets and shop prizes (src/lib/tickets.ts)
    'solimo_camp', // camp builds and items placed on the meadow (src/lib/camp.ts)
    'solimo_dailyPath', // today's home trail (src/lib/dailyPath.ts)
    'solimo_palmPath', // today's Palm Island trail
    'solimo_kaitenAt', // where Kaiten stood on the meadow
    'solimo_answerLog', // answers per day, for the weekly note (src/lib/weekly.ts)
    'solimo_noticed', // strengths Kaiten has mentioned lately
  ]);
}

/**
 * Islands the explorer has planted a flag on (visual map progress).
 */
export async function getIslandFlags(): Promise<ActivityId[]> {
  const data = await AsyncStorage.getItem(KEYS.ISLAND_FLAGS);
  if (!data) return [];
  try {
    const parsed = JSON.parse(data) as ActivityId[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addIslandFlag(activityId: ActivityId): Promise<void> {
  const flags = await getIslandFlags();
  if (flags.includes(activityId)) return;
  flags.push(activityId);
  await AsyncStorage.setItem(KEYS.ISLAND_FLAGS, JSON.stringify(flags));
}

/**
 * Get the current daily streak count
 */
export async function getStreak(): Promise<number> {
  const [countStr, lastDate] = await Promise.all([
    AsyncStorage.getItem(KEYS.STREAK_COUNT),
    AsyncStorage.getItem(KEYS.STREAK_LAST_DATE),
  ]);
  if (!countStr || !lastDate) return 0;

  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));

  // If last streak date is today, streak is still active
  if (lastDate === today) return parseInt(countStr, 10);
  // If last streak date was yesterday, streak is still valid but not yet bumped
  if (lastDate === yesterday) return parseInt(countStr, 10);
  // Streak broken — more than 1 day gap
  return 0;
}

/**
 * Increment (or start) the daily streak.
 * Only increments once per day — safe to call multiple times.
 */
export async function incrementStreak(): Promise<number> {
  const [countStr, lastDate] = await Promise.all([
    AsyncStorage.getItem(KEYS.STREAK_COUNT),
    AsyncStorage.getItem(KEYS.STREAK_LAST_DATE),
  ]);

  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));

  // Already incremented today — no double counting
  if (lastDate === today) return parseInt(countStr || '1', 10);

  let newCount: number;
  if (lastDate === yesterday) {
    // Consecutive day — extend streak
    newCount = parseInt(countStr || '0', 10) + 1;
  } else {
    // Streak broken or first day ever — start fresh
    newCount = 1;
  }

  await Promise.all([
    AsyncStorage.setItem(KEYS.STREAK_COUNT, newCount.toString()),
    AsyncStorage.setItem(KEYS.STREAK_LAST_DATE, today),
  ]);
  return newCount;
}

/**
 * Check if onboarding has been completed
 */
export async function isOnboardingDone(): Promise<boolean> {
  const value = await AsyncStorage.getItem(KEYS.ONBOARDING_DONE);
  return value === 'true';
}

/**
 * Mark onboarding as completed
 */
export async function setOnboardingDone(): Promise<void> {
  await AsyncStorage.setItem(KEYS.ONBOARDING_DONE, 'true');
}

/**
 * Increment and return local session round for activity+age band.
 * Used to vary prompts/themes across repeated play sessions.
 */
export async function getNextSessionRound(activityId: string, ageBand: AgeBand): Promise<number> {
  const key = getSessionKey(activityId, ageBand);
  const data = await AsyncStorage.getItem(KEYS.SESSION_COUNTERS);
  const counters = data ? JSON.parse(data) : {};
  const nextRound = (Number(counters[key]) || 0) + 1;
  counters[key] = nextRound;
  await AsyncStorage.setItem(KEYS.SESSION_COUNTERS, JSON.stringify(counters));
  return nextRound;
}

/**
 * Get best local result for activity+age band.
 */
export async function getLocalBestResult(
  activityId: string,
  ageBand: AgeBand
): Promise<LocalBestResult | null> {
  const key = getResultKey(activityId, ageBand);
  const data = await AsyncStorage.getItem(KEYS.BEST_RESULTS);
  const results = data ? JSON.parse(data) : {};
  return (results[key] as LocalBestResult) || null;
}

/**
 * Save local result and update best values for activity+age band.
 */
export async function saveLocalGameResult(
  activityId: string,
  ageBand: AgeBand,
  accuracy: number,
  elapsedSec: number | null
): Promise<LocalBestResult> {
  const key = getResultKey(activityId, ageBand);
  const data = await AsyncStorage.getItem(KEYS.BEST_RESULTS);
  const results = data ? JSON.parse(data) : {};

  const previous = (results[key] as LocalBestResult | undefined) || null;
  const bestAccuracy = previous ? Math.max(previous.bestAccuracy, accuracy) : accuracy;

  const fastestTimeSec =
    elapsedSec === null
      ? (previous?.fastestTimeSec ?? null)
      : previous?.fastestTimeSec === null || previous?.fastestTimeSec === undefined
        ? elapsedSec
        : Math.min(previous.fastestTimeSec, elapsedSec);

  const updated: LocalBestResult = {
    bestAccuracy,
    fastestTimeSec,
    plays: (previous?.plays || 0) + 1,
    lastPlayedAt: new Date().toISOString(),
  };

  results[key] = updated;
  await AsyncStorage.setItem(KEYS.BEST_RESULTS, JSON.stringify(results));
  return updated;
}
