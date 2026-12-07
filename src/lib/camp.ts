import AsyncStorage from '@react-native-async-storage/async-storage';
import { STICKERS, type StickerCollection } from './stickers';
import { PRIZES } from './prizes';

/**
 * Kaiten's Camp: the part of the home meadow the child builds.
 *
 * - Builds: every treasure chest gives a build piece. Tapping it in the
 *   backpack sends Kaiten to the build site, where it goes up with a hammer.
 *   No precise placing needed (it snaps to its spot), so a 3-year-old can do
 *   it. A finished build stays, and the next one's site appears.
 * - Things they won (stickers, shop prizes) come out of the backpack onto the
 *   meadow, and can be dragged anywhere, or back into the backpack.
 * - One bush somewhere on the meadow hides a ticket each day.
 */
const KEY = 'solimo_camp';

export type BuildId = 'treehouse' | 'castle' | 'rocket';

export interface Build {
  id: BuildId;
  name: string;
  emoji: string;
  /** What each piece adds, in order (Kaiten says it as it goes up) */
  pieces: string[];
}

export const BUILDS: Build[] = [
  { id: 'treehouse', name: 'Treehouse', emoji: '🌳', pieces: ['floor', 'walls', 'roof', 'ladder and flag'] },
  { id: 'castle', name: 'Castle', emoji: '🏰', pieces: ['wall', 'towers', 'tower roofs', 'gate and flags'] },
  { id: 'rocket', name: 'Rocket', emoji: '🚀', pieces: ['launch pad', 'rocket body', 'fins', 'nose and window'] },
];

/** Something from the backpack standing on the meadow */
export interface Placed {
  uid: string;
  kind: 'sticker' | 'prize';
  /** Sticker id or prize id */
  ref: string;
  emoji: string;
  /** Position as fractions of the world's width and height */
  fx: number;
  fy: number;
}

export interface CampState {
  placed: Placed[];
  /** Pieces built, per build */
  built: Record<BuildId, number>;
  /** Pieces in the backpack, waiting to be built */
  pieces: number;
  /** Date the hidden ticket was found */
  ticketFound?: string;
  /** The welcome piece was given */
  welcomed: boolean;
  /** The child has looked around the meadow (stops the "swipe" hint) */
  explored: boolean;
}

const EMPTY: CampState = {
  placed: [],
  built: { treehouse: 0, castle: 0, rocket: 0 },
  pieces: 0,
  welcomed: false,
  explored: false,
};

/** Most things on the meadow at once, so it stays playable */
export const MAX_PLACED = 40;

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}

export function dayNumber(d = new Date()): number {
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
}

export async function getCamp(): Promise<CampState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<CampState>;
      return {
        ...EMPTY,
        ...saved,
        built: { ...EMPTY.built, ...(saved.built ?? {}) },
        placed: Array.isArray(saved.placed) ? saved.placed : [],
      };
    }
  } catch {
    // start fresh
  }
  return { ...EMPTY, built: { ...EMPTY.built }, placed: [] };
}

async function save(state: CampState): Promise<CampState> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  return state;
}

export async function updateCamp(change: (s: CampState) => void): Promise<CampState> {
  const state = await getCamp();
  change(state);
  return save(state);
}

/** The build being worked on, or null when all are done */
export function currentBuild(state: CampState): Build | null {
  return BUILDS.find((b) => state.built[b.id] < b.pieces.length) ?? null;
}

export const isBuildDone = (state: CampState, id: BuildId) =>
  state.built[id] >= (BUILDS.find((b) => b.id === id)?.pieces.length ?? 0);

/** A chest (or the welcome gift) gives a piece; none once everything is built */
export async function addBuildPiece(): Promise<CampState> {
  return updateCamp((s) => {
    const b = currentBuild(s);
    if (!b) return;
    const waiting = b.pieces.length - s.built[b.id];
    if (s.pieces < waiting) s.pieces += 1;
  });
}

/** Use a piece from the backpack: the current build grows by one */
export async function buildPiece(): Promise<{ state: CampState; build: Build | null; piece: number }> {
  let build: Build | null = null;
  let piece = -1;
  const state = await updateCamp((s) => {
    const b = currentBuild(s);
    if (!b || s.pieces <= 0) return;
    piece = s.built[b.id];
    s.built[b.id] += 1;
    s.pieces -= 1;
    build = b;
  });
  return { state, build, piece };
}

/** What can come out of the backpack: owned stickers and prizes, minus what is already out */
export interface BackpackItem {
  kind: 'sticker' | 'prize';
  ref: string;
  emoji: string;
  name: string;
  /** Copies still in the backpack */
  left: number;
}

export function backpackItems(state: CampState, stickers: StickerCollection, prizes: string[]): BackpackItem[] {
  const out = (kind: Placed['kind'], ref: string) => state.placed.filter((p) => p.kind === kind && p.ref === ref).length;
  const items: BackpackItem[] = [];
  for (const p of PRIZES) {
    if (prizes.includes(p.id)) items.push({ kind: 'prize', ref: p.id, emoji: p.emoji, name: p.name, left: 1 - out('prize', p.id) });
  }
  for (const s of STICKERS) {
    const n = stickers[s.id] ?? 0;
    if (n > 0) items.push({ kind: 'sticker', ref: s.id, emoji: s.emoji, name: s.name, left: n - out('sticker', s.id) });
  }
  return items;
}

export function nameOf(p: Pick<Placed, 'kind' | 'ref'>): string {
  if (p.kind === 'prize') return PRIZES.find((x) => x.id === p.ref)?.name ?? '';
  return STICKERS.find((x) => x.id === p.ref)?.name ?? '';
}

/** How a placed thing moves on the meadow */
export type ThingMotion = 'still' | 'walk' | 'slow' | 'fly' | 'jump' | 'bob' | 'hover';

const STICKER_MOTION: Record<string, ThingMotion> = {
  '🦋': 'fly', '🦜': 'fly', '🦉': 'fly', '🦅': 'fly', '🐉': 'fly', '🐞': 'walk',
  '🐐': 'walk', '🦓': 'walk', '🦊': 'walk', '🦀': 'walk', '🦄': 'walk', '🦔': 'walk', '🐍': 'slow',
  '🐢': 'slow', '🐌': 'slow', '🐸': 'jump', '🐬': 'jump', '🐠': 'jump', '🐙': 'jump',
  '🚀': 'hover', '🪄': 'hover', '🎈': 'hover', '🌈': 'bob', '⭐': 'bob', '💎': 'bob', '👑': 'bob', '🏆': 'bob', '🗝️': 'bob',
  '⛵': 'bob', '🐚': 'still',
};
const PRIZE_MOTION: Record<string, ThingMotion> = {
  still: 'still', sail: 'bob', swim: 'slow', walk: 'walk', fly: 'fly', bob: 'bob', jump: 'jump', soar: 'fly',
};

export function motionOf(p: Pick<Placed, 'kind' | 'ref' | 'emoji'>): ThingMotion {
  if (p.kind === 'prize') {
    const prize = PRIZES.find((x) => x.id === p.ref);
    return prize ? PRIZE_MOTION[prize.motion] ?? 'still' : 'still';
  }
  return STICKER_MOTION[p.emoji] ?? 'still';
}
