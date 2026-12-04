import type { TicketState } from './tickets';

/**
 * Prizes from the Explorer Shop. Every prize lives on the island map, and
 * many of them move: the map becomes the child's own world.
 */
export type PrizeMotion = 'still' | 'sail' | 'swim' | 'walk' | 'fly' | 'bob' | 'jump' | 'soar';

export interface Prize {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  /** Shown in the shop: what it does on the island */
  blurb: string;
  /** Where it lives on the map (fractions of the map's width / height) */
  x: number;
  y: number;
  motion: PrizeMotion;
  /** Size relative to an island */
  scale?: number;
}

export const PRIZES: Prize[] = [
  { id: 'shells', name: 'Seashells', emoji: '🐚', cost: 15, blurb: 'Shiny shells by the lagoon', x: 0.42, y: 0.63, motion: 'still', scale: 0.7 },
  { id: 'palm', name: 'Palm tree', emoji: '🌴', cost: 25, blurb: 'A palm tree that sways', x: 0.35, y: 0.33, motion: 'bob' },
  { id: 'boat', name: 'Sailboat', emoji: '⛵', cost: 35, blurb: 'Sails across the lagoon', x: 0.5, y: 0.68, motion: 'sail' },
  { id: 'turtle', name: 'Sea turtle', emoji: '🐢', cost: 45, blurb: 'Swims in little circles', x: 0.66, y: 0.33, motion: 'swim', scale: 0.8 },
  { id: 'crab', name: 'Crab friend', emoji: '🦀', cost: 50, blurb: 'Scuttles side to side', x: 0.58, y: 0.6, motion: 'walk', scale: 0.75 },
  { id: 'balloon', name: 'Balloon', emoji: '🎈', cost: 60, blurb: 'Floats up in the sky', x: 0.93, y: 0.08, motion: 'bob' },
  { id: 'parrot', name: 'Parrot', emoji: '🦜', cost: 70, blurb: 'Flies around the islands', x: 0.7, y: 0.45, motion: 'fly', scale: 0.85 },
  { id: 'dolphin', name: 'Dolphin', emoji: '🐬', cost: 80, blurb: 'Jumps out of the waves', x: 0.07, y: 0.93, motion: 'jump' },
  { id: 'hut', name: 'Explorer hut', emoji: '🛖', cost: 100, blurb: 'A cozy hut for the explorers', x: 0.64, y: 0.66, motion: 'still' },
  { id: 'rainbow', name: 'Rainbow', emoji: '🌈', cost: 120, blurb: 'A rainbow over the lagoon', x: 0.5, y: 0.34, motion: 'still', scale: 1.3 },
  { id: 'whale', name: 'Whale', emoji: '🐳', cost: 150, blurb: 'A big friendly whale', x: 0.92, y: 0.93, motion: 'swim', scale: 1.2 },
  { id: 'ship', name: 'Pirate flag', emoji: '🏴‍☠️', cost: 200, blurb: 'Waves over the islands', x: 0.07, y: 0.07, motion: 'bob' },
  { id: 'unicorn', name: 'Unicorn', emoji: '🦄', cost: 250, blurb: 'Prances on the lagoon shore', x: 0.4, y: 0.52, motion: 'walk' },
  { id: 'dragon', name: 'Friendly dragon', emoji: '🐉', cost: 300, blurb: 'Soars over the whole map!', x: 0.5, y: 0.5, motion: 'soar', scale: 1.3 },
];

export const prizeById = (id?: string) => PRIZES.find((p) => p.id === id);

/** What the jar is saving for: the chosen goal, else the cheapest prize not owned yet */
export function currentGoal(state: TicketState): Prize | undefined {
  const chosen = prizeById(state.goal);
  if (chosen && !state.owned.includes(chosen.id)) return chosen;
  return PRIZES.filter((p) => !state.owned.includes(p.id)).sort((a, b) => a.cost - b.cost)[0];
}
