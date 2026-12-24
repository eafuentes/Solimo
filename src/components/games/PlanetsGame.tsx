import React from 'react';
import { AgeBand } from '../../types';
import { PlanetArt } from '@/components/space/PlanetArt';
import { SPACE_QUESTIONS, bodyById, type BodyId } from '@/lib/space';
import { ExplorerGame, type ExplorerKit, type ExplorerQuestion } from './ExplorerGame';

interface PlanetsGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
  /** Landed here: questions about this place come first */
  planet?: BodyId;
}

const QUESTIONS = Object.fromEntries(
  Object.entries(SPACE_QUESTIONS).map(([age, list]) => [
    age,
    list.map((q): ExplorerQuestion<BodyId> => (q.kind === 'order' ? q : { ...q, options: q.options.map((o) => ({ ...o, thing: o.body })) })),
  ])
) as Record<AgeBand, ExplorerQuestion<BodyId>[]>;

const KIT: ExplorerKit<BodyId> = {
  activity: 'planets',
  questions: QUESTIONS,
  nameOf: (b) => bodyById(b)!.name,
  sizeOf: (b) => bodyById(b)!.size,
  Art: ({ id, size }) => <PlanetArt body={id} size={size} />,
  // "Starting next to the Sun": the Sun sits before the first slot
  lead: (q, size) => (/Sun/.test(q.text) ? <PlanetArt body="sun" size={size} /> : null),
  theme: {
    background: '#EEF0FF',
    ink: '#1E1B4B',
    card: '#1E1B4B',
    cardEdge: '#4338CA',
    cardText: '#FFFFFF',
    slots: 'rgba(30,27,75,0.9)',
    slotEdge: '#A5B4FC',
    factTitle: '🔭 Did you know?',
  },
};

/**
 * Planet Explorer: learning the Sun, the planets and our Moon.
 *
 * 3–4: tap the picture (the red planet, the one with rings, the biggest one).
 * 5–6: planet names, the Sun is a star, the Moon goes around Earth.
 * 7–8: the order from the Sun (tap them in order), why Mars is red.
 * 9–10: rocky and giant planets, years and days, sunlight's trip to Earth.
 */
export function PlanetsGame({ planet, ...props }: PlanetsGameProps) {
  return <ExplorerGame kit={KIT} focus={planet} {...props} />;
}
