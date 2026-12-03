import { ActivityId } from '@/types';

export interface IslandDefinition {
  id: ActivityId;
  islandName: string;
  emoji: string;
  accentColor: string;
  mapX: number;
  mapY: number;
  questHint: string;
}

/** Normalized 0–1 positions on the explorer map canvas */
export const ISLANDS: IslandDefinition[] = [
  {
    id: 'colors',
    islandName: 'Rainbow Meadow',
    emoji: '🌈',
    accentColor: '#FF6B6B',
    mapX: 0.18,
    mapY: 0.28,
    questHint: 'Paint the meadow with colors!',
  },
  {
    id: 'shapes',
    islandName: 'Shape Mountains',
    emoji: '⛰️',
    accentColor: '#4D96FF',
    mapX: 0.42,
    mapY: 0.18,
    questHint: 'Find shapes in the peaks!',
  },
  {
    id: 'numbers',
    islandName: 'Number Bridge',
    emoji: '🌉',
    accentColor: '#FFD93D',
    mapX: 0.68,
    mapY: 0.26,
    questHint: 'Collect numbers for the bridge!',
  },
  {
    id: 'patterns',
    islandName: 'Stepping Stones',
    emoji: '🪨',
    accentColor: '#9B59B6',
    mapX: 0.82,
    mapY: 0.48,
    questHint: 'Place the next stone!',
  },
  {
    id: 'memory',
    islandName: 'Treasure Forest',
    emoji: '🌲',
    accentColor: '#A8E6CF',
    mapX: 0.72,
    mapY: 0.72,
    questHint: 'Match treasure chests!',
  },
  {
    id: 'sorting',
    islandName: 'Sorting Shore',
    emoji: '🏖️',
    accentColor: '#FF8C42',
    mapX: 0.48,
    mapY: 0.78,
    questHint: 'Sort into the right bags!',
  },
  {
    id: 'logic',
    islandName: 'Lookout Hill',
    emoji: '🔭',
    accentColor: '#5FD3B0',
    mapX: 0.22,
    mapY: 0.68,
    questHint: 'Solve clues on the hill!',
  },
  {
    id: 'writing',
    islandName: 'Letter Trail',
    emoji: '✏️',
    accentColor: '#F472B6',
    mapX: 0.08,
    mapY: 0.48,
    questHint: 'Trace letters with Buddy!',
  },
];

export function getIslandByActivityId(activityId: ActivityId): IslandDefinition {
  return ISLANDS.find((i) => i.id === activityId) ?? ISLANDS[0];
}

export function getIslandDisplayName(activityId: ActivityId): string {
  return getIslandByActivityId(activityId).islandName;
}
