import { ActivityId } from '@/types';
import { STICKERS, StickerCollection } from '@/lib/stickers';

/**
 * Islands that grow.
 *
 * Every finished quest is a visit, and visits make the island grow: a
 * sprout, a tree, a little house, a friend who moves in, and finally a
 * castle. The map slowly becomes the child's own world — something they
 * built, and love showing to grown-ups.
 *
 * Visits are counted from stickers (one is awarded per finished quest), so
 * there is no separate counter to keep in sync.
 */

/** The friend who moves in at the 8th visit — one per island */
export const ISLAND_FRIENDS: Record<ActivityId, { emoji: string; name: string }> = {
  colors: { emoji: '🦋', name: 'a butterfly friend' },
  shapes: { emoji: '🐐', name: 'a mountain goat friend' },
  numbers: { emoji: '🐞', name: 'a ladybug friend' },
  patterns: { emoji: '🐸', name: 'a frog friend' },
  memory: { emoji: '🦉', name: 'an owl friend' },
  sorting: { emoji: '🦀', name: 'a crab friend' },
  logic: { emoji: '🦅', name: 'an eagle friend' },
  writing: { emoji: '🦔', name: 'a hedgehog friend' },
  planets: { emoji: '🛰️', name: 'a little satellite' },
  pixels: { emoji: '🐢', name: 'a sea turtle friend' },
  dinos: { emoji: '🦕', name: 'a baby dinosaur friend' },
};

interface Stage {
  visits: number;
  emoji: (island: ActivityId) => string;
  name: (island: ActivityId) => string;
  /** Where it sits around the island, in island-sizes from its center */
  slot: { dx: number; dy: number };
  /** Replaces an earlier stage in the same slot (the tree replaces the sprout) */
  replaces?: number;
}

export const GROWTH_STAGES: Stage[] = [
  { visits: 1, emoji: () => '🌱', name: () => 'a sprout', slot: { dx: -0.6, dy: 0.3 } },
  { visits: 3, emoji: () => '🌳', name: () => 'a tree', slot: { dx: -0.6, dy: 0.3 }, replaces: 0 },
  { visits: 5, emoji: () => '🛖', name: () => 'a little house', slot: { dx: 0.6, dy: 0.3 } },
  {
    visits: 8,
    emoji: (i) => ISLAND_FRIENDS[i].emoji,
    name: (i) => ISLAND_FRIENDS[i].name,
    slot: { dx: -0.76, dy: -0.14 },
  },
  { visits: 12, emoji: () => '🏰', name: () => 'a castle', slot: { dx: 0.76, dy: -0.14 } },
];

/** Finished quests on an island = stickers earned there */
export function islandVisits(collection: StickerCollection, island: ActivityId): number {
  return STICKERS.filter((s) => s.island === island).reduce((sum, s) => sum + (collection[s.id] ?? 0), 0);
}

export function allIslandVisits(collection: StickerCollection): Record<ActivityId, number> {
  const out = {} as Record<ActivityId, number>;
  (Object.keys(ISLAND_FRIENDS) as ActivityId[]).forEach((id) => {
    out[id] = islandVisits(collection, id);
  });
  return out;
}

/** 0–5: how many growth stages the island has reached */
export function growthLevel(visits: number): number {
  return GROWTH_STAGES.filter((s) => visits >= s.visits).length;
}

/** What to draw on the island right now */
export function islandDecorations(
  island: ActivityId,
  visits: number
): Array<{ emoji: string; dx: number; dy: number }> {
  const reached = GROWTH_STAGES.map((s, i) => ({ s, i })).filter(({ s }) => visits >= s.visits);
  const replaced = new Set(reached.map(({ s }) => s.replaces).filter((r): r is number => r !== undefined));
  return reached
    .filter(({ i }) => !replaced.has(i))
    .map(({ s }) => ({ emoji: s.emoji(island), dx: s.slot.dx, dy: s.slot.dy }));
}

/** The growth this visit unlocked, if any — for the end-of-quest message */
export function newGrowth(island: ActivityId, visitsNow: number): { emoji: string; name: string } | null {
  const stage = GROWTH_STAGES.find((s) => s.visits === visitsNow);
  return stage ? { emoji: stage.emoji(island), name: stage.name(island) } : null;
}

/** Visits still needed for the next growth (null when fully grown) */
export function nextGrowthIn(visits: number): number | null {
  const next = GROWTH_STAGES.find((s) => s.visits > visits);
  return next ? next.visits - visits : null;
}
