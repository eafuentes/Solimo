/**
 * Solimo's drawing style, shared by every piece of our own art (town pieces,
 * stickers, prizes, island friends): warm flat colors, a soft light stripe,
 * and a dark brown outline. Kaiten's colors run through it: his teal shirt,
 * khaki shorts, orange backpack.
 */
export const INK = '#4A2E17';
export const st = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
export const thin = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Kaiten's palette, plus a few colors the stickers need */
export const C = {
  teal: '#3FA7A3',
  tealLight: '#7FD3CC',
  khaki: '#D8B98A',
  cream: '#FFF1D6',
  orange: '#F08A3C',
  orangeLight: '#FFB774',
  red: '#E85D4A',
  redLight: '#FF8A7A',
  wood: '#B7742F',
  woodDark: '#8B5A2B',
  glass: '#9BE3FF',
  yellow: '#FFD34D',
  gold: '#F2B92E',
  goldLight: '#FFE08A',
  green: '#5DBB63',
  greenDark: '#3E8E47',
  greenLight: '#8FD694',
  stone: '#C9D1DA',
  stoneDark: '#A7B1BD',
  blue: '#4D96FF',
  blueLight: '#9CC6FF',
  sea: '#5BB8E8',
  purple: '#9B6DE0',
  purpleLight: '#C9A8F5',
  pink: '#FF9EC4',
  pinkLight: '#FFD0E2',
  navy: '#2E3A6B',
  white: '#FFFFFF',
};
