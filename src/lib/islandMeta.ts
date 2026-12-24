import { ActivityId } from '@/types';

export interface IslandDefinition {
  id: ActivityId;
  islandName: string;
  emoji: string;
  accentColor: string;
  mapX: number;
  mapY: number;
  questHint: string;
  /** In the middle of the map (the lagoon), not on the ring the boat sails */
  hub?: boolean;
}

/** Normalized 0–1 island *centers* on the explorer map, arranged in a ring (clockwise) */
export const ISLANDS: IslandDefinition[] = [
  {
    id: 'colors',
    islandName: 'Rainbow Meadow',
    emoji: '🌈',
    accentColor: '#FF6B6B',
    mapX: 0.2,
    mapY: 0.2,
    questHint: 'Color a picture with crayons!',
  },
  {
    id: 'shapes',
    islandName: 'Shape Mountains',
    emoji: '⛰️',
    accentColor: '#4D96FF',
    mapX: 0.5,
    mapY: 0.13,
    questHint: 'Find shapes in the peaks!',
  },
  {
    id: 'numbers',
    islandName: 'Number Bridge',
    emoji: '🌉',
    accentColor: '#FFD93D',
    mapX: 0.8,
    mapY: 0.2,
    questHint: 'Collect numbers for the bridge!',
  },
  {
    id: 'patterns',
    islandName: 'Stepping Stones',
    emoji: '🪨',
    accentColor: '#9B59B6',
    mapX: 0.86,
    mapY: 0.5,
    questHint: 'Place the next stone!',
  },
  {
    id: 'memory',
    islandName: 'Treasure Forest',
    emoji: '🌲',
    accentColor: '#A8E6CF',
    mapX: 0.78,
    mapY: 0.8,
    questHint: 'Match treasure chests!',
  },
  {
    id: 'sorting',
    islandName: 'Sorting Shore',
    emoji: '🏖️',
    accentColor: '#FF8C42',
    mapX: 0.5,
    mapY: 0.86,
    questHint: 'Sort into the right bags!',
  },
  {
    id: 'logic',
    islandName: 'Lookout Hill',
    emoji: '🔭',
    accentColor: '#5FD3B0',
    mapX: 0.22,
    mapY: 0.8,
    questHint: 'Solve clues on the hill!',
  },
  {
    id: 'writing',
    islandName: 'Letter Trail',
    emoji: '✏️',
    accentColor: '#F472B6',
    mapX: 0.14,
    mapY: 0.5,
    questHint: 'Trace letters with Buddy!',
  },
  {
    id: 'pixels',
    islandName: 'Puzzle Lagoon',
    emoji: '🧩',
    accentColor: '#0891B2',
    mapX: 0.5,
    mapY: 0.5,
    questHint: 'Find the hidden picture!',
    hub: true,
  },
];

/**
 * Space: not an island on the map (the rocket at camp flies there), but its
 * game is played like one, so it has the same kind of definition.
 */
export const SPACE: IslandDefinition = {
  id: 'planets',
  islandName: 'Outer Space',
  emoji: '🚀',
  accentColor: '#3730A3',
  mapX: 0,
  mapY: 0,
  questHint: 'Fly to the planets!',
};

/** Dinosaur Valley: through the castle gate at camp, played like an island too */
export const VALLEY: IslandDefinition = {
  id: 'dinos',
  islandName: 'Dinosaur Valley',
  emoji: '🦕',
  accentColor: '#B45309',
  mapX: 0,
  mapY: 0,
  questHint: 'Dig up dinosaurs!',
};

export function getIslandByActivityId(activityId: ActivityId): IslandDefinition {
  if (activityId === 'planets') return SPACE;
  if (activityId === 'dinos') return VALLEY;
  return ISLANDS.find((i) => i.id === activityId) ?? ISLANDS[0];
}

export function getIslandDisplayName(activityId: ActivityId): string {
  return getIslandByActivityId(activityId).islandName;
}
