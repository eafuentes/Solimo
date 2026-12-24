import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityId } from '@/types';

/**
 * Sticker collection — the long-term reward loop.
 *
 * Every finished quest earns a sticker from that island. Sets of six per
 * island (one rare shiny) give kids a visible goal that lasts weeks, and the
 * surprise of what's inside the pack is a strong reason to come back.
 */
export interface Sticker {
  id: string;
  island: ActivityId;
  emoji: string;
  name: string;
  shiny?: boolean;
}

const def = (island: ActivityId, list: Array<[string, string, boolean?]>): Sticker[] =>
  list.map(([emoji, name, shiny], i) => ({ id: `${island}-${i}`, island, emoji, name, shiny: !!shiny }));

export const STICKERS: Sticker[] = [
  ...def('colors', [['🌈', 'Rainbow'], ['🦋', 'Butterfly'], ['🌷', 'Tulip'], ['🦜', 'Parrot'], ['🎨', 'Paint Palette'], ['🦄', 'Unicorn', true]]),
  ...def('shapes', [['⛰️', 'Mountain'], ['🔺', 'Triangle'], ['🟦', 'Square Block'], ['⭐', 'Star'], ['🐐', 'Mountain Goat'], ['💎', 'Diamond', true]]),
  ...def('pixels', [['🧩', 'Puzzle Piece'], ['🐢', 'Sea Turtle'], ['🐠', 'Tropical Fish'], ['🖼️', 'Picture Frame'], ['🐙', 'Octopus'], ['🌟', 'Glowing Star', true]]),
  ...def('dinos', [['🦴', 'Fossil Bone'], ['🥚', 'Dino Egg'], ['🌋', 'Volcano'], ['🦕', 'Long Neck'], ['🦖', 'T. rex'], ['🟠', 'Amber Gem', true]]),
  ...def('planets', [['🚀', 'Rocket'], ['🧑‍🚀', 'Astronaut'], ['🪐', 'Ringed Planet'], ['🌙', 'Crescent Moon'], ['☄️', 'Comet'], ['🌌', 'Milky Way', true]]),
  ...def('numbers', [['🌉', 'Bridge'], ['🧮', 'Abacus'], ['🎲', 'Dice'], ['🐞', 'Ladybug'], ['🔢', 'Number Blocks'], ['🏆', 'Trophy', true]]),
  ...def('patterns', [['🪨', 'Stepping Stone'], ['🐸', 'Frog'], ['🐢', 'Turtle'], ['🦓', 'Zebra'], ['🐍', 'Snake'], ['🐉', 'Dragon', true]]),
  ...def('memory', [['🌲', 'Pine Tree'], ['🦊', 'Fox'], ['🍄', 'Mushroom'], ['🦉', 'Owl'], ['🗝️', 'Golden Key'], ['👑', 'Crown', true]]),
  ...def('sorting', [['🐚', 'Seashell'], ['🦀', 'Crab'], ['🐠', 'Fish'], ['⛵', 'Sailboat'], ['🐬', 'Dolphin'], ['🐙', 'Octopus', true]]),
  ...def('logic', [['🔭', 'Telescope'], ['🧭', 'Compass'], ['🗺️', 'Map'], ['🏰', 'Castle'], ['🦅', 'Eagle'], ['🚀', 'Rocket', true]]),
  ...def('writing', [['✏️', 'Pencil'], ['📜', 'Scroll'], ['🐌', 'Snail'], ['🦔', 'Hedgehog'], ['📚', 'Books'], ['🪄', 'Magic Wand', true]]),
];

export const STICKERS_PER_ISLAND = 6;

const KEY = 'solimo_stickers';

/** Owned stickers: id → how many times it was found. */
export type StickerCollection = Record<string, number>;

export async function getStickerCollection(): Promise<StickerCollection> {
  try {
    const data = await AsyncStorage.getItem(KEY);
    const parsed = data ? JSON.parse(data) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function clearStickers(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export interface StickerAward {
  sticker: Sticker;
  isNew: boolean;
  count: number;
  ownedOnIsland: number;
  /** Finished quests on this island, including this one (drives island growth) */
  islandVisits: number;
}

/**
 * Pick a sticker for a finished quest on `island`.
 *
 * Mostly new ones (so sets always get finished), sometimes a repeat (so a
 * new one still feels special), and the shiny only once the child owns at
 * least three from the island — it should feel earned.
 */
export function pickSticker(
  island: ActivityId,
  collection: StickerCollection,
  rand: () => number = Math.random
): Sticker {
  const set = STICKERS.filter((s) => s.island === island);
  const regular = set.filter((s) => !s.shiny);
  const shiny = set.find((s) => s.shiny);
  const ownedCount = set.filter((s) => collection[s.id]).length;
  const unownedRegular = regular.filter((s) => !collection[s.id]);

  if (shiny && !collection[shiny.id] && ownedCount >= 3) {
    // Last one missing → always the shiny; otherwise a 1-in-3 chance
    if (unownedRegular.length === 0 || rand() < 0.34) return shiny;
  }
  if (unownedRegular.length > 0 && rand() < 0.75) {
    return unownedRegular[Math.floor(rand() * unownedRegular.length)];
  }
  return regular[Math.floor(rand() * regular.length)];
}

export async function awardSticker(island: ActivityId): Promise<StickerAward> {
  const collection = await getStickerCollection();
  const sticker = pickSticker(island, collection);
  const count = (collection[sticker.id] ?? 0) + 1;
  collection[sticker.id] = count;
  await AsyncStorage.setItem(KEY, JSON.stringify(collection));
  const islandSet = STICKERS.filter((s) => s.island === island);
  const ownedOnIsland = islandSet.filter((s) => collection[s.id]).length;
  const islandVisits = islandSet.reduce((sum, s) => sum + (collection[s.id] ?? 0), 0);
  return { sticker, isNew: count === 1, count, ownedOnIsland, islandVisits };
}

export function countOwned(collection: StickerCollection): number {
  return STICKERS.filter((s) => collection[s.id]).length;
}
