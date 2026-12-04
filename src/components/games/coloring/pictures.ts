/**
 * Coloring-book pictures for Rainbow Meadow.
 *
 * Each picture is a set of regions drawn in a 300×240 box. "Quest" regions
 * have a color the child is asked to use (in order); the others are free
 * to color any way the child likes, just for fun.
 */

export type ColorName = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'brown' | 'black';

export const CRAYONS: Record<ColorName, string> = {
  red: '#EF4444',
  orange: '#F97316',
  yellow: '#FACC15',
  green: '#22C55E',
  blue: '#3B82F6',
  purple: '#A855F7',
  pink: '#EC4899',
  brown: '#92400E',
  black: '#1F2937',
};

export interface Region {
  id: string;
  /** How the voice names it: "the SUN" */
  name: string;
  /** SVG path in a 300×240 box */
  d: string;
  /** Where sparkles appear */
  c: [number, number];
  /** Quest regions: the color to use. Free regions have none. */
  color?: ColorName;
}

export interface Picture {
  id: string;
  title: string;
  /** Drawn in this order (later regions sit on top) */
  regions: Region[];
  /** Quest order: region ids */
  quest: string[];
  /** Region names alone are ambiguous ("the second stripe"): always light up the target */
  alwaysGlow?: boolean;
}

/** A circle as a path (so every region is just a path) */
const circ = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/** A rainbow stripe: half ring between radius R and r around (150, 200) */
const stripe = (R: number, r: number) =>
  `M${150 - R} 200 A${R} ${R} 0 0 1 ${150 + R} 200 L${150 + r} 200 A${r} ${r} 0 0 0 ${150 - r} 200 Z`;

export const PICTURES: Picture[] = [
  {
    id: 'meadow',
    title: 'Sunny Meadow',
    regions: [
      { id: 'sky', name: 'the SKY', d: 'M0 0 H300 V200 H0 Z', c: [150, 110], color: 'blue' },
      { id: 'sun', name: 'the SUN', d: circ(250, 48, 26), c: [250, 48], color: 'yellow' },
      { id: 'cloud', name: 'the cloud', d: 'M50 70 a16 16 0 0 1 22 -20 a22 22 0 0 1 40 0 a16 16 0 0 1 18 20 Z', c: [90, 60] },
      { id: 'grass', name: 'the GRASS', d: 'M0 160 Q80 140 160 158 T300 150 V240 H0 Z', c: [240, 200], color: 'green' },
      { id: 'trunk', name: 'the tree TRUNK', d: 'M40 120 H58 V200 H40 Z', c: [49, 175], color: 'brown' },
      { id: 'leaves', name: 'the leaves', d: circ(49, 105, 30), c: [49, 100] },
      { id: 'stem', name: 'the stem', d: 'M176 165 H181 V215 H176 Z', c: [178, 200] },
      {
        id: 'flower',
        name: 'the FLOWER',
        d: [circ(178, 147, 9), circ(191, 156, 9), circ(186, 171, 9), circ(170, 171, 9), circ(165, 156, 9)].join(' '),
        c: [178, 146],
        color: 'red',
      },
      { id: 'middle', name: 'the middle of the flower', d: circ(178, 161, 7), c: [178, 161] },
    ],
    quest: ['sun', 'sky', 'grass', 'flower', 'trunk'],
  },
  {
    id: 'house',
    title: 'Little House',
    regions: [
      { id: 'sky', name: 'the sky', d: 'M0 0 H300 V190 H0 Z', c: [40, 40] },
      { id: 'sun', name: 'the sun', d: circ(260, 40, 22), c: [260, 40] },
      { id: 'ground', name: 'the ground', d: 'M0 190 H300 V240 H0 Z', c: [150, 220] },
      { id: 'chimney', name: 'the chimney', d: 'M180 52 H196 V88 L180 75 Z', c: [188, 64] },
      { id: 'wall', name: 'the WALLS', d: 'M90 110 H210 V200 H90 Z', c: [110, 180], color: 'yellow' },
      { id: 'roof', name: 'the ROOF', d: 'M75 112 L150 50 L225 112 Z', c: [150, 90], color: 'red' },
      { id: 'door', name: 'the DOOR', d: 'M135 150 H165 V200 H135 Z', c: [150, 175], color: 'brown' },
      { id: 'window', name: 'the WINDOWS', d: 'M102 125 H128 V150 H102 Z M172 125 H198 V150 H172 Z', c: [115, 137], color: 'blue' },
      { id: 'bush', name: 'the BUSHES', d: [circ(36, 192, 20), circ(58, 186, 16), circ(258, 192, 20), circ(276, 188, 14)].join(' '), c: [40, 190], color: 'green' },
    ],
    quest: ['roof', 'wall', 'door', 'window', 'bush'],
  },
  {
    id: 'sea',
    title: 'Under the Sea',
    regions: [
      { id: 'water', name: 'the WATER', d: 'M0 0 H300 V200 H0 Z', c: [240, 120], color: 'blue' },
      { id: 'bubbles', name: 'the bubbles', d: [circ(215, 50, 8), circ(228, 30, 5), circ(205, 25, 4)].join(' '), c: [215, 40] },
      { id: 'sand', name: 'the sand', d: 'M0 200 Q150 185 300 200 V240 H0 Z', c: [160, 225] },
      {
        id: 'seaweed',
        name: 'the SEAWEED',
        d: 'M40 205 C30 180 55 165 42 140 C32 120 52 105 45 90 C62 110 50 125 58 145 C66 165 48 180 56 205 Z',
        c: [48, 150],
        color: 'green',
      },
      { id: 'fish', name: 'the FISH', d: 'M120 90 a40 26 0 1 0 80 0 a40 26 0 1 0 -80 0 Z M120 90 L95 70 L95 110 Z', c: [160, 90], color: 'orange' },
      { id: 'eye', name: "the fish's eye", d: circ(185, 85, 4), c: [185, 85] },
      {
        id: 'crab',
        name: 'the CRAB',
        d: ['M170 205 a26 16 0 1 0 52 0 a26 16 0 1 0 -52 0 Z', circ(160, 190, 9), circ(232, 190, 9)].join(' '),
        c: [196, 205],
        color: 'red',
      },
      {
        id: 'star',
        name: 'the STARFISH',
        d: 'M100.0 197.0 L104.1 208.3 L116.2 208.7 L106.7 216.2 L110.0 227.8 L100.0 221.0 L90.0 227.8 L93.3 216.2 L83.8 208.7 L95.9 208.3 Z',
        c: [100, 214],
        color: 'yellow',
      },
    ],
    quest: ['fish', 'water', 'seaweed', 'crab', 'star'],
  },
  {
    id: 'picnic',
    title: 'Fruit Picnic',
    regions: [
      { id: 'blanket', name: 'the blanket', d: 'M0 0 H300 V240 H0 Z', c: [30, 30] },
      { id: 'plate', name: 'the plate', d: 'M30 150 a120 40 0 1 0 240 0 a120 40 0 1 0 -240 0 Z', c: [150, 180] },
      { id: 'orange', name: 'the ORANGE', d: circ(160, 110, 24), c: [160, 110], color: 'orange' },
      { id: 'apple', name: 'the APPLE', d: circ(95, 135, 30), c: [95, 135], color: 'red' },
      { id: 'stem', name: 'the stem', d: 'M93 108 h5 v-14 h-5 Z', c: [95, 100] },
      { id: 'leaf', name: 'the LEAF', d: 'M98 104 q14 -18 30 -10 q-14 16 -30 10 Z', c: [112, 100], color: 'green' },
      {
        id: 'grapes',
        name: 'the GRAPES',
        d: [
          circ(214, 95, 8), circ(230, 95, 8), circ(222, 108, 8), circ(238, 108, 8),
          circ(206, 108, 8), circ(230, 121, 8), circ(214, 121, 8), circ(222, 134, 8),
        ].join(' '),
        c: [222, 112],
        color: 'purple',
      },
      { id: 'banana', name: 'the BANANA', d: 'M140 160 Q190 190 240 140 Q236 132 230 134 Q190 172 146 150 Z', c: [190, 163], color: 'yellow' },
    ],
    quest: ['apple', 'banana', 'grapes', 'orange', 'leaf'],
  },
  {
    id: 'rainbow',
    title: 'Rainbow',
    alwaysGlow: true,
    regions: [
      { id: 'sky', name: 'the sky', d: 'M0 0 H300 V240 H0 Z', c: [30, 30] },
      { id: 'r1', name: 'the TOP stripe', d: stripe(130, 115), c: [150, 77], color: 'red' },
      { id: 'r2', name: 'the next stripe', d: stripe(115, 100), c: [150, 92], color: 'orange' },
      { id: 'r3', name: 'the next stripe', d: stripe(100, 85), c: [150, 107], color: 'yellow' },
      { id: 'r4', name: 'the next stripe', d: stripe(85, 70), c: [150, 122], color: 'green' },
      { id: 'r5', name: 'the next stripe', d: stripe(70, 55), c: [150, 137], color: 'blue' },
      { id: 'r6', name: 'the inside stripe', d: stripe(55, 40), c: [150, 152] },
      { id: 'cloudL', name: 'the cloud', d: [circ(25, 200, 18), circ(45, 192, 16), circ(60, 204, 14)].join(' '), c: [40, 198] },
      { id: 'cloudR', name: 'the cloud', d: [circ(240, 204, 14), circ(255, 192, 16), circ(275, 200, 18)].join(' '), c: [258, 198] },
    ],
    quest: ['r1', 'r2', 'r3', 'r4', 'r5'],
  },
];

/** Secondary colors as mixes of two others (ages 7–8) */
export const MIXES: Partial<Record<ColorName, [ColorName, ColorName]>> = {
  green: ['blue', 'yellow'],
  orange: ['red', 'yellow'],
  purple: ['red', 'blue'],
};

/** Complementary (opposite) colors on the color wheel (ages 9–10) */
export const OPPOSITES: Partial<Record<ColorName, ColorName>> = {
  green: 'red',
  red: 'green',
  orange: 'blue',
  blue: 'orange',
  purple: 'yellow',
  yellow: 'purple',
};
