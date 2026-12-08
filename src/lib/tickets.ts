import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActivityId } from '@/types';

/**
 * Tickets: earned by finishing quests, saved toward prizes that appear on
 * the explorer's island map.
 *
 * Designed around effort and variety, not grinding:
 * - every finished quest pays, mistakes or not (persistence earns a bonus),
 * - replaying the same island on the same day pays less and less, so trying
 *   a different island is always the better deal,
 * - a daily treasure for the first quest of the day brings kids back.
 */
const KEY = 'solimo_tickets';

export interface TicketState {
  balance: number;
  /** All tickets ever earned (never goes down) */
  lifetime: number;
  /** Prize ids bought */
  owned: string[];
  /** The prize the child chose to save for */
  goal?: string;
  /** Quests finished today, per island, for diminishing replays */
  today: { date: string; counts: Partial<Record<ActivityId, number>> };
  /** Islands ever finished (for the new-island bonus) */
  islandsDone: ActivityId[];
}

export interface TicketLine {
  emoji: string;
  label: string;
  amount: number;
}

export interface TicketAward {
  lines: TicketLine[];
  total: number;
  state: TicketState;
}

const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A fresh state every time: callers push into owned/islandsDone, so nothing may be shared */
const empty = (): TicketState => ({ balance: 0, lifetime: 0, owned: [], today: { date: todayKey(), counts: {} }, islandsDone: [] });

export async function getTickets(): Promise<TicketState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const state = raw ? { ...empty(), ...(JSON.parse(raw) as Partial<TicketState>) } : empty();
    if (state.today?.date !== todayKey()) state.today = { date: todayKey(), counts: {} };
    return state;
  } catch {
    return empty();
  }
}

async function save(state: TicketState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

/** Base tickets for a quest, by how many times this island was finished today */
export function questTickets(playsToday: number): number {
  return [10, 10, 6, 4][playsToday] ?? 2;
}

/** Work out a quest's tickets (pure, for tests and previews) */
export function computeAward(
  state: TicketState,
  activityId: ActivityId,
  result: { mistakes: number; bestCombo: number }
): TicketLine[] {
  const playsToday = state.today.counts[activityId] ?? 0;
  const firstToday = Object.values(state.today.counts).every((n) => !n);
  const lines: TicketLine[] = [];
  const base = questTickets(playsToday);
  lines.push({ emoji: '🗺️', label: playsToday === 0 ? 'Quest complete' : 'Played again', amount: base });
  if (firstToday) lines.push({ emoji: '🌅', label: 'Daily treasure', amount: 5 });
  if (!state.islandsDone.includes(activityId)) lines.push({ emoji: '🏝️', label: 'New island explored', amount: 10 });
  if (result.bestCombo >= 3) lines.push({ emoji: '🔥', label: `${result.bestCombo} in a row`, amount: 3 });
  if (result.mistakes > 0) lines.push({ emoji: '💪', label: 'Never gave up', amount: 3 });
  return lines;
}

export async function awardTickets(
  activityId: ActivityId,
  result: { mistakes: number; bestCombo: number }
): Promise<TicketAward> {
  const state = await getTickets();
  const lines = computeAward(state, activityId, result);
  const total = lines.reduce((n, l) => n + l.amount, 0);
  state.balance += total;
  state.lifetime += total;
  state.today.counts[activityId] = (state.today.counts[activityId] ?? 0) + 1;
  if (!state.islandsDone.includes(activityId)) state.islandsDone.push(activityId);
  await save(state);
  return { lines, total, state };
}

/** A bonus outside a quest (the trail's treasure chest) */
export async function addBonusTickets(amount: number): Promise<TicketState> {
  const state = await getTickets();
  state.balance += amount;
  state.lifetime += amount;
  await save(state);
  return state;
}

/** Spend tickets on a prize. Returns the new state, or null if it can't be bought. */
export async function buyPrize(prizeId: string, cost: number): Promise<TicketState | null> {
  const state = await getTickets();
  if (state.owned.includes(prizeId) || state.balance < cost) return null;
  state.balance -= cost;
  state.owned.push(prizeId);
  if (state.goal === prizeId) state.goal = undefined;
  await save(state);
  return state;
}

export async function setGoal(prizeId: string | undefined): Promise<TicketState> {
  const state = await getTickets();
  state.goal = prizeId;
  await save(state);
  return state;
}
