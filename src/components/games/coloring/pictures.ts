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

/** A five-point star centered on (cx, cy) */
const star = (cx: number, cy: number, R: number, r = R * 0.45) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    return `${i === 0 ? 'M' : 'L'}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }).join(' ') + ' Z';

/** A little five-petal flower */
const flower = (cx: number, cy: number, r: number) =>
  [0, 1, 2, 3, 4]
    .map((i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return circ(+(cx + r * Math.cos(a)).toFixed(1), +(cy + r * Math.sin(a)).toFixed(1), r);
    })
    .join(' ');

/** An ellipse as a path */
const oval = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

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
  {
    id: 'dino',
    title: 'Friendly Dino',
    regions: [
      { id: 'sky', name: 'the sky', d: 'M0 0 H300 V190 H0 Z', c: [120, 40] },
      { id: 'sun', name: 'the SUN', d: circ(40, 40, 22), c: [40, 40], color: 'yellow' },
      { id: 'volcano', name: 'the volcano', d: 'M200 190 L236 96 L266 96 L300 170 V190 Z', c: [255, 150] },
      { id: 'lava', name: 'the LAVA', d: 'M236 96 Q251 70 266 96 L262 108 Q251 98 240 108 Z', c: [251, 92], color: 'red' },
      { id: 'ground', name: 'the GROUND', d: 'M0 185 Q150 170 300 185 V240 H0 Z', c: [40, 220], color: 'brown' },
      { id: 'legs', name: 'the legs', d: 'M96 170 h18 v32 h-18 Z M146 170 h18 v32 h-18 Z', c: [105, 192] },
      { id: 'spikes', name: 'the SPIKES', d: 'M95 128 L102 106 L114 124 Z M117 122 L126 100 L136 120 Z M140 122 L150 102 L158 124 Z', c: [126, 110], color: 'orange' },
      {
        id: 'dino',
        name: 'the DINOSAUR',
        d: [
          'M80 140 Q40 150 18 180 Q55 172 86 162 Z',
          oval(130, 150, 55, 32),
          'M160 132 Q170 96 180 72 L198 76 Q190 106 182 142 Z',
          oval(198, 68, 22, 15),
        ].join(' '),
        c: [130, 152],
        color: 'green',
      },
      { id: 'eye', name: "the dino's eye", d: circ(204, 63, 3.5), c: [204, 63] },
    ],
    quest: ['dino', 'spikes', 'sun', 'lava', 'ground'],
  },
  {
    id: 'rocket',
    title: 'Space Rocket',
    regions: [
      { id: 'space', name: 'space', d: 'M0 0 H300 V240 H0 Z', c: [260, 110] },
      { id: 'stars', name: 'the stars', d: [star(240, 40, 12), star(110, 200, 9), star(270, 120, 8), star(30, 150, 10)].join(' '), c: [240, 40] },
      { id: 'ring', name: "the planet's ring", d: oval(60, 66, 42, 10), c: [22, 66] },
      { id: 'planet', name: 'the PLANET', d: circ(60, 60, 26), c: [60, 52], color: 'purple' },
      { id: 'moon', name: 'the MOON', d: circ(250, 195, 26), c: [250, 195], color: 'yellow' },
      { id: 'flame', name: 'the FLAME', d: 'M130 168 Q150 236 170 168 Z', c: [150, 190], color: 'orange' },
      { id: 'fins', name: 'the fins', d: 'M124 128 L98 178 L124 172 Z M176 128 L202 178 L176 172 Z', c: [110, 165] },
      { id: 'body', name: 'the ROCKET', d: 'M150 28 Q178 60 178 110 V172 H122 V110 Q122 60 150 28 Z', c: [150, 140], color: 'red' },
      { id: 'window', name: 'the WINDOW', d: circ(150, 92, 14), c: [150, 92], color: 'blue' },
    ],
    quest: ['body', 'window', 'flame', 'moon', 'planet'],
  },
  {
    id: 'castle',
    title: 'Magic Castle',
    regions: [
      { id: 'sky', name: 'the SKY', d: 'M0 0 H300 V200 H0 Z', c: [150, 50], color: 'blue' },
      { id: 'grass', name: 'the GRASS', d: 'M0 200 H300 V240 H0 Z', c: [40, 222], color: 'green' },
      { id: 'flags', name: 'the FLAGS', d: 'M80 36 V16 L98 23 L80 30 Z M220 36 V16 L238 23 L220 30 Z', c: [88, 23], color: 'red' },
      { id: 'towers', name: 'the towers', d: 'M60 80 H100 V200 H60 Z M200 80 H240 V200 H200 Z', c: [80, 150] },
      { id: 'roofs', name: 'the ROOFS', d: 'M54 82 L80 34 L106 82 Z M194 82 L220 34 L246 82 Z', c: [80, 66], color: 'purple' },
      { id: 'wall', name: 'the castle wall', d: 'M100 200 V105 H114 V120 H128 V105 H142 V120 H158 V105 H172 V120 H186 V105 H200 V200 Z', c: [118, 140] },
      { id: 'windows', name: 'the windows', d: 'M74 100 h12 v18 h-12 Z M214 100 h12 v18 h-12 Z', c: [80, 109] },
      { id: 'gate', name: 'the GATE', d: 'M132 200 V168 a18 18 0 0 1 36 0 V200 Z', c: [150, 182], color: 'brown' },
    ],
    quest: ['roofs', 'gate', 'flags', 'grass', 'sky'],
  },
  {
    id: 'cat',
    title: 'Kitty Cat',
    regions: [
      { id: 'wall', name: 'the wall', d: 'M0 0 H300 V240 H0 Z', c: [40, 40] },
      { id: 'rug', name: 'the RUG', d: oval(150, 205, 120, 26), c: [70, 210], color: 'blue' },
      { id: 'tail', name: 'the tail', d: 'M190 188 Q250 190 240 128 Q236 118 228 126 Q236 174 190 176 Z', c: [236, 160] },
      {
        id: 'cat',
        name: 'the CAT',
        d: [oval(150, 165, 50, 38), 'M124 84 L118 50 L146 70 Z M176 84 L182 50 L154 70 Z', circ(150, 100, 34)].join(' '),
        c: [150, 170],
        color: 'orange',
      },
      { id: 'eyes', name: 'the EYES', d: [circ(137, 94, 6), circ(163, 94, 6)].join(' '), c: [150, 94], color: 'green' },
      { id: 'nose', name: 'the nose', d: 'M144 106 h12 l-6 7 Z', c: [150, 108] },
      { id: 'yarn', name: 'the YARN BALL', d: circ(50, 178, 20), c: [50, 178], color: 'pink' },
      { id: 'bowl', name: 'the BOWL', d: 'M240 196 h50 l-7 22 h-36 Z', c: [265, 206], color: 'red' },
    ],
    quest: ['cat', 'eyes', 'rug', 'yarn', 'bowl'],
  },
  {
    id: 'butterfly',
    title: 'Butterfly Garden',
    regions: [
      { id: 'sky', name: 'the sky', d: 'M0 0 H300 V240 H0 Z', c: [30, 30] },
      { id: 'grass', name: 'the grass', d: 'M0 214 Q150 198 300 214 V240 H0 Z', c: [150, 228] },
      { id: 'flowers', name: 'the FLOWERS', d: [flower(40, 196, 9), flower(260, 196, 9)].join(' '), c: [40, 186], color: 'red' },
      { id: 'centers', name: 'the middle of the flowers', d: [circ(40, 196, 6), circ(260, 196, 6)].join(' '), c: [40, 196] },
      { id: 'big', name: 'the BIG WINGS', d: 'M147 112 C110 36 46 50 70 112 Z M153 112 C190 36 254 50 230 112 Z', c: [95, 90], color: 'purple' },
      { id: 'small', name: 'the SMALL WINGS', d: 'M147 116 C100 120 82 178 126 166 Z M153 116 C200 120 218 178 174 166 Z', c: [118, 145], color: 'orange' },
      { id: 'spots', name: 'the SPOTS', d: [circ(96, 84, 9), circ(204, 84, 9)].join(' '), c: [96, 84], color: 'yellow' },
      { id: 'feelers', name: 'the feelers', d: 'M147 80 Q140 64 132 58 L135 55 Q144 62 151 78 Z M153 80 Q160 64 168 58 L165 55 Q156 62 149 78 Z', c: [135, 60] },
      { id: 'body', name: 'the BODY', d: oval(150, 125, 6, 48), c: [150, 125], color: 'black' },
    ],
    quest: ['big', 'small', 'spots', 'body', 'flowers'],
  },
  {
    id: 'car',
    title: 'Zoom Car',
    regions: [
      { id: 'sky', name: 'the sky', d: 'M0 0 H300 V170 H0 Z', c: [150, 50] },
      { id: 'sun', name: 'the SUN', d: circ(258, 40, 22), c: [258, 40], color: 'yellow' },
      { id: 'cloud', name: 'the cloud', d: 'M40 70 a14 14 0 0 1 20 -18 a20 20 0 0 1 36 0 a14 14 0 0 1 16 18 Z', c: [76, 60] },
      { id: 'road', name: 'the road', d: 'M0 170 H300 V240 H0 Z', c: [150, 225] },
      { id: 'lines', name: 'the road lines', d: 'M20 222 h40 v6 h-40 Z M130 222 h40 v6 h-40 Z M240 222 h40 v6 h-40 Z', c: [150, 225] },
      { id: 'car', name: 'the CAR', d: 'M50 178 V142 Q50 130 62 128 L95 126 L120 96 H190 L218 126 L244 130 Q256 132 256 146 V178 Z', c: [150, 150], color: 'red' },
      { id: 'windows', name: 'the WINDOWS', d: 'M124 104 H152 V126 H106 Z M160 104 H186 L208 126 H160 Z', c: [140, 116], color: 'blue' },
      { id: 'light', name: 'the LIGHT', d: 'M242 138 h12 v12 h-12 Z', c: [248, 144], color: 'orange' },
      { id: 'wheels', name: 'the WHEELS', d: [circ(95, 178, 20), circ(210, 178, 20)].join(' '), c: [95, 178], color: 'black' },
      { id: 'hubs', name: 'the hubcaps', d: [circ(95, 178, 8), circ(210, 178, 8)].join(' '), c: [95, 178] },
    ],
    quest: ['car', 'wheels', 'windows', 'sun', 'light'],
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

// ── Coloring Studio ─────────────────────────────────────────────

/** The studio's bigger crayon box: every game crayon plus a few softer shades */
export const STUDIO_CRAYONS: Array<{ name: string; hex: string }> = [
  ...(Object.keys(CRAYONS) as ColorName[]).map((name) => ({ name, hex: CRAYONS[name] })),
  { name: 'light blue', hex: '#7DD3FC' },
  { name: 'mint', hex: '#86EFAC' },
  { name: 'peach', hex: '#FED7AA' },
  { name: 'gray', hex: '#9CA3AF' },
  { name: 'white', hex: '#FFFFFF' },
];

/** The magic crayon paints each tap the next color of the rainbow */
export const RAINBOW_CYCLE = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#A855F7', '#EC4899'];

/**
 * Stickers needed before a studio picture opens. The first six are open from
 * day one; the rest give a reason to come back and finish island quests.
 */
export function studioUnlockAt(index: number): number {
  return index < 6 ? 0 : (index - 5) * 3;
}
