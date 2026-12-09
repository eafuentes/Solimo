import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

/**
 * Solimo's own town pieces, drawn in the same storybook style as Kaiten's
 * camp (the treehouse, castle and rocket): warm flat colors, a soft light
 * stripe, and a dark brown outline. Kaiten's colors run through them: his
 * teal shirt, khaki shorts, orange backpack.
 *
 * Every piece stands on the ground at the bottom of a 100×100 box. Vehicles
 * face left (the meadow flips them when they drive right).
 */

const INK = '#4A2E17';
const st = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
const thin = { stroke: INK, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Kaiten's palette */
const C = {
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
  green: '#5DBB63',
  greenDark: '#3E8E47',
  greenLight: '#8FD694',
  stone: '#C9D1DA',
  stoneDark: '#A7B1BD',
  white: '#FFFFFF',
};

function Win({ x, y, w = 14, h = 14, lit }: { x: number; y: number; w?: number; h?: number; lit?: boolean }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={2} fill={lit ? C.yellow : C.glass} {...thin} />
      <Path d={`M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}`} stroke={INK} strokeWidth={1.5} />
    </G>
  );
}

function Door({ x, y, w = 14, h = 22, color = C.woodDark }: { x: number; y: number; w?: number; h?: number; color?: string }) {
  return (
    <G>
      <Path d={`M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z`} fill={color} {...thin} />
      <Circle cx={x + w * 0.75} cy={y + h * 0.6} r={1.6} fill={C.yellow} />
    </G>
  );
}

function House() {
  return (
    <G>
      <Rect x={20} y={48} width={60} height={46} fill={C.cream} {...st} />
      <Rect x={22} y={50} width={56} height={6} fill="#FFFFFF" opacity={0.5} />
      <Path d="M12 52 L50 18 L88 52 Z" fill={C.red} {...st} />
      <Path d="M24 46 L50 24 L76 46" stroke={C.redLight} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Rect x={64} y={24} width={9} height={16} fill={C.woodDark} {...thin} />
      <Win x={28} y={60} />
      <Door x={54} y={70} />
    </G>
  );
}

function GardenHouse() {
  return (
    <G>
      <Rect x={24} y={50} width={52} height={44} fill={C.khaki} {...st} />
      <Path d="M16 54 L50 22 L84 54 Z" fill={C.teal} {...st} />
      <Path d="M27 48 L50 28 L73 48" stroke={C.tealLight} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Win x={31} y={60} />
      <Door x={54} y={70} color={C.orange} />
      {/* The garden: a round bush and a flower */}
      <Circle cx={14} cy={86} r={10} fill={C.green} {...st} />
      <Circle cx={88} cy={88} r={8} fill={C.green} {...st} />
      <Circle cx={88} cy={84} r={3} fill={C.yellow} {...thin} />
      <Circle cx={11} cy={82} r={2.5} fill={C.redLight} />
    </G>
  );
}

function Tower() {
  return (
    <G>
      <Rect x={28} y={8} width={44} height={86} rx={3} fill={C.teal} {...st} />
      <Rect x={31} y={11} width={8} height={80} fill={C.tealLight} opacity={0.6} />
      {[16, 32, 48, 64].map((y) => (
        <G key={y}>
          <Win x={36} y={y} w={11} h={11} lit={y === 32} />
          <Win x={53} y={y} w={11} h={11} lit={y === 64} />
        </G>
      ))}
      <Rect x={42} y={80} width={16} height={14} fill={C.glass} {...thin} />
      <Line x1={50} y1={8} x2={50} y2={0} {...thin} />
      <Circle cx={50} cy={1.5} r={2} fill={C.red} />
    </G>
  );
}

function School() {
  return (
    <G>
      <Rect x={10} y={46} width={80} height={48} fill={C.red} {...st} />
      <Path d="M12 60 H88 M12 74 H88" stroke="#C94A39" strokeWidth={1.5} />
      <Path d="M30 46 L50 24 L70 46 Z" fill={C.cream} {...st} />
      <Circle cx={50} cy={36} r={5} fill={C.yellow} {...thin} />
      <Path d="M50 33 V36 H52.5" stroke={INK} strokeWidth={1.3} fill="none" />
      <Line x1={50} y1={24} x2={50} y2={8} {...thin} />
      <Path d="M50 8 L64 12 L50 16 Z" fill={C.teal} {...thin} />
      <Win x={16} y={56} />
      <Win x={70} y={56} />
      <Door x={43} y={70} w={14} h={24} color={C.woodDark} />
    </G>
  );
}

function Shop() {
  return (
    <G>
      <Rect x={16} y={40} width={68} height={54} fill={C.cream} {...st} />
      <Rect x={12} y={28} width={76} height={14} rx={3} fill={C.orange} {...st} />
      {/* Striped awning */}
      <Path d="M14 42 H86 L82 54 H18 Z" fill={C.white} {...st} />
      {[22, 38, 54, 70].map((x) => (
        <Path key={x} d={`M${x} 42 H${x + 8} L${x + 7} 54 H${x - 1} Z`} fill={C.red} />
      ))}
      <Path d="M14 42 H86 L82 54 H18 Z" fill="none" {...st} />
      <Rect x={22} y={60} width={26} height={20} rx={2} fill={C.glass} {...thin} />
      <Circle cx={30} cy={74} r={4} fill={C.red} />
      <Circle cx={39} cy={75} r={3.5} fill={C.yellow} />
      <Door x={58} y={64} w={16} h={30} color={C.teal} />
    </G>
  );
}

function Hospital() {
  return (
    <G>
      <Rect x={14} y={30} width={72} height={64} rx={3} fill={C.white} {...st} />
      <Rect x={16} y={32} width={68} height={6} fill="#E8F4FF" />
      <Circle cx={50} cy={22} r={13} fill={C.white} {...st} />
      <Path d="M46 14 H54 V18 H58 V26 H54 V30 H46 V26 H42 V18 H46 Z" fill={C.red} {...thin} />
      <Win x={22} y={44} />
      <Win x={64} y={44} />
      <Win x={22} y={64} />
      <Win x={64} y={64} />
      <Rect x={40} y={66} width={20} height={28} fill={C.glass} {...thin} />
      <Line x1={50} y1={66} x2={50} y2={94} {...thin} />
    </G>
  );
}

function Castle() {
  const tower = (x: number) => (
    <G>
      <Rect x={x} y={30} width={22} height={64} fill={C.stone} {...st} />
      <Path d={`M${x - 3} 32 L${x + 11} 10 L${x + 25} 32 Z`} fill={C.teal} {...st} />
      <Line x1={x + 11} y1={10} x2={x + 11} y2={2} {...thin} />
      <Path d={`M${x + 11} 2 L${x + 20} 5 L${x + 11} 8 Z`} fill={C.orange} {...thin} />
      <Rect x={x + 7} y={44} width={8} height={12} rx={4} fill={C.woodDark} {...thin} />
    </G>
  );
  return (
    <G>
      <Rect x={26} y={46} width={48} height={48} fill={C.stone} {...st} />
      {[26, 40, 54, 66].map((x) => (
        <Rect key={x} x={x} y={38} width={8} height={9} fill={C.stone} {...thin} />
      ))}
      <Path d="M28 62 H72 M28 78 H72 M40 46 V62 M58 62 V78" stroke={C.stoneDark} strokeWidth={1.5} />
      {tower(6)}
      {tower(72)}
      <Path d="M40 94 V76 A10 10 0 0 1 60 76 V94 Z" fill={C.wood} {...st} />
      <Path d="M44 80 V94 M50 76 V94 M56 80 V94" stroke={C.woodDark} strokeWidth={1.5} />
    </G>
  );
}

function Factory() {
  return (
    <G>
      {/* Smoke: puffy, friendly */}
      <Circle cx={80} cy={14} r={6} fill="#F3F4F6" {...thin} />
      <Circle cx={88} cy={6} r={5} fill="#F3F4F6" {...thin} />
      <Rect x={72} y={20} width={14} height={40} fill={C.red} {...st} />
      <Path d="M72 28 H86" stroke={C.white} strokeWidth={3} />
      <Path d="M8 94 V48 L28 36 V48 L48 36 V48 L68 36 V94 Z" fill={C.khaki} {...st} />
      <Rect x={66} y={56} width={26} height={38} fill={C.orange} {...st} />
      <Win x={16} y={58} w={12} h={12} lit />
      <Win x={36} y={58} w={12} h={12} />
      <Rect x={22} y={76} width={20} height={18} fill={C.woodDark} {...thin} />
      <Path d="M22 82 H42 M22 88 H42" stroke={INK} strokeWidth={1.2} />
    </G>
  );
}

function Fountain() {
  return (
    <G>
      {/* Water arcs */}
      <Path d="M50 30 C40 20 28 28 24 52" stroke={C.glass} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M50 30 C60 20 72 28 76 52" stroke={C.glass} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M50 32 V14" stroke={C.glass} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={50} cy={11} r={4} fill={C.glass} />
      <Rect x={44} y={30} width={12} height={34} fill={C.stone} {...st} />
      <Ellipse cx={50} cy={30} rx={14} ry={5} fill={C.stone} {...st} />
      <Path d="M8 72 Q50 62 92 72 L88 92 Q50 98 12 92 Z" fill={C.stone} {...st} />
      <Ellipse cx={50} cy={72} rx={40} ry={8} fill="#6FC8F0" {...st} />
      <Path d="M30 72 Q36 69 42 72 M58 73 Q64 70 70 73" stroke={C.white} strokeWidth={2} fill="none" strokeLinecap="round" />
    </G>
  );
}

function BigWheel() {
  const cabins = [C.red, C.yellow, C.teal, C.orange, C.green, '#B07CF0'];
  return (
    <G>
      <Path d="M50 50 L28 94 M50 50 L72 94" {...st} strokeWidth={4} />
      <Circle cx={50} cy={48} r={34} fill="none" {...st} />
      <Circle cx={50} cy={48} r={30} fill="none" stroke="#FFFFFF" strokeWidth={2} />
      {cabins.map((_, i) => {
        const a = (i / cabins.length) * Math.PI * 2;
        return <Line key={`s${i}`} x1={50} y1={48} x2={50 + Math.cos(a) * 34} y2={48 + Math.sin(a) * 34} {...thin} />;
      })}
      {cabins.map((c, i) => {
        const a = (i / cabins.length) * Math.PI * 2;
        const x = 50 + Math.cos(a) * 34;
        const y = 48 + Math.sin(a) * 34;
        return <Rect key={`c${i}`} x={x - 6} y={y - 3} width={12} height={10} rx={3} fill={c} {...thin} />;
      })}
      <Circle cx={50} cy={48} r={5} fill={C.yellow} {...thin} />
      <Rect x={20} y={90} width={60} height={6} rx={2} fill={C.woodDark} {...thin} />
    </G>
  );
}

function RoundTree() {
  return (
    <G>
      <Path d="M44 94 L46 60 H54 L56 94 Z" fill={C.woodDark} {...st} />
      <Circle cx={50} cy={40} r={30} fill={C.green} {...st} />
      <Circle cx={38} cy={30} r={9} fill={C.greenLight} opacity={0.7} />
      <Circle cx={62} cy={46} r={3.5} fill={C.red} {...thin} />
      <Circle cx={40} cy={52} r={3.5} fill={C.red} {...thin} />
    </G>
  );
}

function Pine() {
  return (
    <G>
      <Rect x={45} y={78} width={10} height={16} fill={C.woodDark} {...st} />
      <Path d="M50 6 L76 44 H62 L82 80 H18 L38 44 H24 Z" fill={C.greenDark} {...st} />
      <Path d="M50 16 L40 34" stroke={C.greenLight} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M42 50 L32 68" stroke={C.greenLight} strokeWidth={3.5} strokeLinecap="round" />
    </G>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <G>
      <Circle cx={x} cy={84} r={9} fill="#374151" {...st} />
      <Circle cx={x} cy={84} r={3.5} fill={C.stone} />
    </G>
  );
}

function Car() {
  return (
    <G>
      <Path d="M8 82 V66 Q8 60 16 58 L28 56 L38 42 H66 Q72 42 76 50 L82 58 Q92 60 92 68 V82 Z" fill={C.orange} {...st} />
      <Path d="M40 48 L33 58 H54 V48 Z" fill={C.glass} {...thin} />
      <Path d="M58 48 V58 H76 L71 50 Q69 48 66 48 Z" fill={C.glass} {...thin} />
      <Path d="M14 64 H86" stroke={C.orangeLight} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={12} cy={70} r={3} fill={C.yellow} {...thin} />
      <Wheel x={28} />
      <Wheel x={72} />
    </G>
  );
}

function Bus() {
  return (
    <G>
      <Rect x={6} y={34} width={88} height={50} rx={8} fill={C.yellow} {...st} />
      <Path d="M8 66 H92" stroke={INK} strokeWidth={2} />
      <Path d="M8 70 H92" stroke={C.orange} strokeWidth={4} />
      {[14, 34, 54, 74].map((x) => (
        <Rect key={x} x={x} y={42} width={14} height={16} rx={2} fill={C.glass} {...thin} />
      ))}
      <Circle cx={10} cy={76} r={3} fill={C.white} {...thin} />
      <Wheel x={24} />
      <Wheel x={76} />
    </G>
  );
}

function FireTruck() {
  return (
    <G>
      <Path d="M6 84 V58 Q6 50 12 48 L20 46 V36 H40 V84 Z" fill={C.red} {...st} />
      <Rect x={40} y={46} width={54} height={38} rx={3} fill={C.red} {...st} />
      <Rect x={22} y={40} width={14} height={14} rx={2} fill={C.glass} {...thin} />
      <Rect x={26} y={30} width={10} height={6} rx={2} fill="#4D96FF" {...thin} />
      {/* Ladder on top */}
      <Path d="M44 40 H92 M44 46 H92" stroke={C.stone} strokeWidth={3} />
      {[50, 60, 70, 80, 90].map((x) => (
        <Line key={x} x1={x} y1={40} x2={x} y2={46} stroke={C.stone} strokeWidth={2.5} />
      ))}
      <Path d="M44 64 H94" stroke={C.white} strokeWidth={3} />
      <Wheel x={22} />
      <Wheel x={76} />
    </G>
  );
}

function TrafficLight() {
  return (
    <G>
      <Rect x={46} y={60} width={8} height={34} fill="#6B7280" {...st} />
      <Rect x={34} y={6} width={32} height={58} rx={8} fill="#374151" {...st} />
      <Circle cx={50} cy={20} r={7} fill={C.red} {...thin} />
      <Circle cx={50} cy={35} r={7} fill={C.yellow} {...thin} />
      <Circle cx={50} cy={50} r={7} fill={C.green} {...thin} />
    </G>
  );
}

const ART: Record<string, () => React.JSX.Element> = {
  house: House,
  home: GardenHouse,
  tower: Tower,
  school: School,
  shop: Shop,
  hospital: Hospital,
  castle: Castle,
  factory: Factory,
  fountain: Fountain,
  wheel: BigWheel,
  tree: RoundTree,
  pine: Pine,
  car: Car,
  bus: Bus,
  firetruck: FireTruck,
  light: TrafficLight,
};

export const hasCityArt = (id: string) => id in ART;

/** One town piece, drawn at size×size points */
export function CityArt({ id, size }: { id: string; size: number }) {
  const Art = ART[id];
  if (!Art) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Art />
    </Svg>
  );
}
