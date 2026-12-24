import React from 'react';
import { AgeBand } from '../../types';
import { DinoArt } from '@/components/dinos/DinoArt';
import { DINO_QUESTIONS, dinoById, type DinoId } from '@/lib/dinos';
import { ExplorerGame, type ExplorerKit, type ExplorerQuestion } from './ExplorerGame';

interface DinosGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
  reviews?: unknown[];
  /** Just dug up: questions about this dinosaur come first */
  dino?: DinoId;
}

const QUESTIONS = Object.fromEntries(
  Object.entries(DINO_QUESTIONS).map(([age, list]) => [
    age,
    list.map((q): ExplorerQuestion<DinoId> => (q.kind === 'order' ? q : { ...q, options: q.options.map((o) => ({ ...o, thing: o.dino })) })),
  ])
) as Record<AgeBand, ExplorerQuestion<DinoId>[]>;

const KIT: ExplorerKit<DinoId> = {
  activity: 'dinos',
  questions: QUESTIONS,
  nameOf: (d) => dinoById(d)!.name,
  sizeOf: (d) => dinoById(d)!.size,
  Art: ({ id, size }) => <DinoArt dino={id} size={size} />,
  theme: {
    background: '#FFF4DE',
    ink: '#4A2E17',
    card: '#FFFBF2',
    cardEdge: '#D8A766',
    cardText: '#4A2E17',
    slots: 'rgba(155,106,60,0.9)',
    slotEdge: '#FFE0A8',
    factTitle: '🦴 Did you know?',
  },
};

/**
 * Dino Explorer: real dinosaurs (and one flying reptile that wasn't one).
 *
 * 3–4: tap the picture (three horns, the long neck, the one that flies).
 * 5–6: names, plant eaters and meat eaters, eggs, fossils.
 * 7–8: teeth and armor, sizes, the asteroid, no people with dinosaurs.
 * 9–10: Triassic, Jurassic, Cretaceous; birds are dinosaurs; how fossils form.
 */
export function DinosGame({ dino, ...props }: DinosGameProps) {
  return <ExplorerGame kit={KIT} focus={dino} {...props} />;
}
