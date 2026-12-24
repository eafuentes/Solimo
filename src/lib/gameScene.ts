import { createContext, useContext } from 'react';
import type { ActivityId } from '@/types';

/**
 * Each island's look inside its games: the scene behind the game, the board
 * the question sits on, the answer tiles and the progress tokens. Shared game
 * pieces (board, tiles, progress) read it from context, so every game on an
 * island takes on that island's look without changes of its own.
 */
export interface GameScene {
  id: ActivityId;
  /** Sky, top to bottom (light at the top so the question stays readable) */
  sky: [string, string];
  /** Ground color at the bottom of the scene */
  ground: string;
  /** Board around the playfield */
  board: { fill: string; border: string; shade: string };
  /** Answer tiles: face, the darker edge under them, and text color */
  tile: { face: string; edge: string; text: string };
  /** What fills the progress row (one per right answer) */
  token: string;
}

export const SCENES: Record<ActivityId, GameScene> = {
  colors: {
    id: 'colors',
    sky: ['#E0F4FF', '#B9E6FF'],
    ground: '#7BCB6E',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#FF8FA3', shade: '#E05A75' },
    tile: { face: '#FFFFFF', edge: '#F9A8D4', text: '#1E293B' },
    token: '🎨',
  },
  shapes: {
    id: 'shapes',
    sky: ['#E3EEFF', '#BCD3FF'],
    ground: '#8FA3BF',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#6FA8FF', shade: '#2F6BD6' },
    tile: { face: '#FFFFFF', edge: '#93C5FD', text: '#1E3A8A' },
    token: '💎',
  },
  numbers: {
    id: 'numbers',
    sky: ['#FFF4D6', '#FFD9A0'],
    ground: '#5FA8E0',
    board: { fill: 'rgba(255,251,235,0.94)', border: '#C98A4B', shade: '#7A4A1E' },
    tile: { face: '#D9954A', edge: '#7A4A1E', text: '#FFFFFF' },
    token: '🪵',
  },
  patterns: {
    id: 'patterns',
    sky: ['#F1E8FF', '#D9C6FF'],
    ground: '#6FBF9A',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#B48AE0', shade: '#7B4DB3' },
    tile: { face: '#FFFFFF', edge: '#C4B5FD', text: '#3B0764' },
    token: '🪨',
  },
  memory: {
    id: 'memory',
    sky: ['#E6FFF3', '#BFF0D8'],
    ground: '#3F9A55',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#5BBF8A', shade: '#2E7D53' },
    tile: { face: '#FFFFFF', edge: '#86EFAC', text: '#14532D' },
    token: '🗝️',
  },
  sorting: {
    id: 'sorting',
    sky: ['#E0F7FF', '#AEE6FA'],
    ground: '#F3D58E',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#FFA463', shade: '#D96A1E' },
    tile: { face: '#FFFFFF', edge: '#FDBA74', text: '#7C2D12' },
    token: '🐚',
  },
  logic: {
    id: 'logic',
    sky: ['#E3FBF4', '#B5EEDD'],
    ground: '#62B86A',
    board: { fill: 'rgba(255,255,255,0.92)', border: '#4FC3A1', shade: '#1F8A6B' },
    tile: { face: '#FFFFFF', edge: '#6EE7B7', text: '#064E3B' },
    token: '⭐',
  },
  writing: {
    id: 'writing',
    sky: ['#FFEAF5', '#FFD1E8'],
    ground: '#8CCB7A',
    board: { fill: 'rgba(255,255,255,0.94)', border: '#F472B6', shade: '#BE3A84' },
    tile: { face: '#FFFFFF', edge: '#F9A8D4', text: '#831843' },
    token: '✏️',
  },
  pixels: {
    id: 'pixels',
    sky: ['#E0FBFF', '#B3EEF7'],
    ground: '#F3D58E',
    board: { fill: 'rgba(255,255,255,0.94)', border: '#22D3EE', shade: '#0E7490' },
    tile: { face: '#FFFFFF', edge: '#67E8F9', text: '#164E63' },
    token: '🧩',
  },
  dinos: {
    id: 'dinos',
    sky: ['#FFE6C2', '#FFD49A'],
    ground: '#A9C96A',
    board: { fill: 'rgba(255,255,255,0.94)', border: '#D8A766', shade: '#8B5A2B' },
    tile: { face: '#FFFFFF', edge: '#E9C48E', text: '#4A2E17' },
    token: '🦴',
  },
  planets: {
    id: 'planets',
    sky: ['#EEEBFF', '#C9C3F7'],
    ground: '#9C97C4',
    board: { fill: 'rgba(255,255,255,0.94)', border: '#6366F1', shade: '#3730A3' },
    tile: { face: '#FFFFFF', edge: '#A5B4FC', text: '#1E1B4B' },
    token: '⭐',
  },
};

export const GameSceneContext = createContext<GameScene | null>(null);

/** The current island's look, or null outside a game */
export function useGameScene(): GameScene | null {
  return useContext(GameSceneContext);
}
