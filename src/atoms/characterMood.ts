import { atom } from 'jotai';

export type CharacterMood = 'idle' | 'walk' | 'think' | 'cheer' | 'nudge' | 'hint';

export const characterMoodAtom = atom<CharacterMood>('idle');

export const celebrationTickAtom = atom(0);
