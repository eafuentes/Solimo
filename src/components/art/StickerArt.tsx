import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Text as RNText } from 'react-native';
import { C, INK, st, thin } from './style';
import { CITY_PARTS } from '@/components/world/meadow/CityArt';
import { DinoBody } from '@/components/dinos/DinoArt';

/**
 * Solimo's own stickers, prizes, island friends and island signs: drawn by
 * us in the same storybook style as the town pieces, so everything a child
 * collects is ours and looks the same on every phone and tablet.
 *
 * Each drawing fits a 100×100 box. They are looked up by the emoji the data
 * already uses (🐢, 🦀…), so a sticker without a drawing yet still shows its
 * emoji.
 */

type Draw = () => React.JSX.Element;

// ─── Little helpers ──────────────────────────────────────────────────────────

function Eye({ x, y, r = 3.4 }: { x: number; y: number; r?: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={INK} />
      <Circle cx={x - r * 0.35} cy={y - r * 0.38} r={r * 0.38} fill={C.white} />
    </G>
  );
}

/** Draws its children and their mirror image (left ↔ right) */
function Mirror({ children }: { children: React.ReactNode }) {
  return (
    <G>
      {children}
      <G transform="translate(100 0) scale(-1 1)">{children}</G>
    </G>
  );
}

/** A thick outlined stroke: tentacles, legs, stems, tails */
function Tube({ d, c, w = 8 }: { d: string; c: string; w?: number }) {
  return (
    <G>
      <Path d={d} stroke={INK} strokeWidth={w + 5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

/** Round puffs merged into one outlined shape (clouds, bushes, manes) */
function Blob({ circles, fill }: { circles: Array<[number, number, number]>; fill: string }) {
  return (
    <G>
      {circles.map(([x, y, r], i) => (
        <Circle key={`o${i}`} cx={x} cy={y} r={r + 1.5} fill={INK} />
      ))}
      {circles.map(([x, y, r], i) => (
        <Circle key={`f${i}`} cx={x} cy={y} r={r} fill={fill} />
      ))}
    </G>
  );
}

/** The soft light stripe on a shape's upper left */
function Shine({ d, w = 3.5 }: { d: string; w?: number }) {
  return <Path d={d} stroke={C.white} strokeWidth={w} opacity={0.6} fill="none" strokeLinecap="round" />;
}

function starPoints(cx: number, cy: number, R: number, r: number, n = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
}

/** A tiny four-point sparkle */
function Sparkle({ x, y, s = 5, c = C.white }: { x: number; y: number; s?: number; c?: string }) {
  const k = s * 0.28;
  return (
    <Path
      d={`M${x} ${y - s} L${x + k} ${y - k} L${x + s} ${y} L${x + k} ${y + k} L${x} ${y + s} L${x - k} ${y + k} L${x - s} ${y} L${x - k} ${y - k} Z`}
      fill={c}
      stroke={INK}
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  );
}

function Cloud({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <Blob
      fill={C.white}
      circles={[
        [x - 8 * k, y + 2 * k, 7 * k],
        [x, y - 3 * k, 9 * k],
        [x + 8 * k, y + 2 * k, 7 * k],
      ]}
    />
  );
}

function Waves({ y, c = C.sea }: { y: number; c?: string }) {
  return (
    <Path
      d={`M6 ${y} q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0`}
      stroke={c}
      strokeWidth={4}
      fill="none"
      strokeLinecap="round"
    />
  );
}

// ─── Colors Island ───────────────────────────────────────────────────────────

function Rainbow() {
  const bands = [C.red, C.orange, C.yellow, C.green, C.blue];
  const arc = (r: number) => `M${50 - r} 72 A${r} ${r} 0 0 1 ${50 + r} 72`;
  return (
    <G>
      <Path d={arc(29.5)} stroke={INK} strokeWidth={28} fill="none" />
      {bands.map((c, i) => (
        <Path key={c} d={arc(39 - i * 4.8)} stroke={c} strokeWidth={5} fill="none" />
      ))}
      <Cloud x={20} y={72} />
      <Cloud x={80} y={72} />
    </G>
  );
}

function Butterfly() {
  return (
    <G>
      <Mirror>
        <Ellipse cx={30} cy={36} rx={19} ry={22} fill={C.orange} {...st} transform="rotate(-28 30 36)" />
        <Circle cx={26} cy={32} r={5} fill={C.yellow} {...thin} />
        <Circle cx={36} cy={44} r={3} fill={C.cream} />
        <Ellipse cx={35} cy={66} rx={13} ry={15} fill={C.teal} {...st} transform="rotate(20 35 66)" />
        <Circle cx={33} cy={68} r={4} fill={C.tealLight} />
        <Path d="M47 22 Q42 10 36 8" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Circle cx={36} cy={8} r={3} fill={INK} />
      </Mirror>
      <Rect x={45} y={24} width={10} height={54} rx={5} fill="#6B4423" {...st} />
      <Circle cx={50} cy={24} r={7} fill="#6B4423" {...st} />
    </G>
  );
}

function Tulip() {
  return (
    <G>
      <Tube d="M50 94 V52" c={C.green} w={5} />
      <Path d="M50 90 Q26 84 28 58 Q44 64 50 80 Z" fill={C.green} {...st} />
      <Path d="M50 86 Q70 80 72 64 Q56 68 50 78 Z" fill={C.greenLight} {...st} />
      <Path d="M30 22 L40 34 L50 18 L60 34 L70 22 L70 42 Q70 60 50 60 Q30 60 30 42 Z" fill={C.red} {...st} />
      <Path d="M50 18 L44 32 Q42 48 50 60 Q58 48 56 32 Z" fill={C.redLight} {...thin} />
      <Shine d="M35 40 Q35 50 40 54" />
    </G>
  );
}

function Parrot() {
  return (
    <G>
      <Rect x={12} y={80} width={76} height={8} rx={4} fill={C.woodDark} {...st} />
      <Path d="M54 74 L60 96 L70 94 L66 72 Z" fill={C.blue} {...st} />
      <Ellipse cx={52} cy={54} rx={20} ry={27} fill={C.red} {...st} />
      <Path d="M56 40 Q78 48 72 76 Q56 72 50 54 Z" fill={C.blue} {...st} />
      <Path d="M58 48 Q70 54 68 66" stroke={C.yellow} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Circle cx={44} cy={30} r={16} fill={C.red} {...st} />
      <Path d="M30 24 Q16 26 20 42 Q26 38 33 35 Z" fill={C.cream} {...st} />
      <Circle cx={45} cy={27} r={6} fill={C.white} {...thin} />
      <Eye x={44} y={27} r={2.8} />
      <Path d="M42 80 v6 M52 80 v6" stroke={C.orange} strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

function Palette() {
  return (
    <G>
      <Path
        d="M50 14 C76 14 92 32 90 52 C88 70 72 70 64 66 C56 62 50 70 56 78 C60 88 46 90 36 86 C18 80 10 62 14 44 C18 26 32 14 50 14 Z"
        fill="#E9C48E"
        {...st}
      />
      <Circle cx={70} cy={50} r={6} fill={C.cream} {...thin} />
      <Circle cx={30} cy={44} r={7} fill={C.red} {...thin} />
      <Circle cx={40} cy={27} r={7} fill={C.yellow} {...thin} />
      <Circle cx={58} cy={25} r={7} fill={C.green} {...thin} />
      <Circle cx={75} cy={33} r={6} fill={C.blue} {...thin} />
      <Circle cx={30} cy={66} r={7} fill={C.purple} {...thin} />
      <Tube d="M44 74 L78 92" c={C.woodDark} w={4} />
      <Path d="M36 66 Q40 74 46 76 L42 70 Z" fill={C.teal} {...thin} />
    </G>
  );
}

function Unicorn() {
  return (
    <G>
      <Blob
        fill={C.pink}
        circles={[
          [62, 26, 9],
          [70, 38, 9],
        ]}
      />
      <Blob
        fill={C.purpleLight}
        circles={[
          [74, 52, 9],
          [74, 66, 8],
        ]}
      />
      <Blob fill={C.tealLight} circles={[[74, 80, 8]]} />
      <Path
        d="M70 92 L66 62 C66 44 60 32 48 30 C36 28 22 34 18 46 C16 54 20 60 28 60 C36 60 40 58 46 60 C50 68 50 80 46 92 Z"
        fill={C.white}
        {...st}
      />
      <Ellipse cx={24} cy={52} rx={7} ry={6} fill={C.pinkLight} />
      <Circle cx={22} cy={51} r={1.6} fill={INK} />
      <Path d="M56 32 L64 14 L66 36 Z" fill={C.white} {...st} />
      <Path d="M46 30 L40 4 L55 26 Z" fill={C.gold} {...st} />
      <Path d="M43 20 L50 18 M41 12 L46 11" stroke={INK} strokeWidth={1.5} />
      <Eye x={44} y={42} r={3.4} />
      <Sparkle x={86} y={14} s={6} c={C.goldLight} />
      <Sparkle x={14} y={20} s={4} c={C.pinkLight} />
    </G>
  );
}

// ─── Shapes Mountain ─────────────────────────────────────────────────────────

function Mountain() {
  return (
    <G>
      <Path d="M6 88 L40 22 L58 52 L67 38 L94 88 Z" fill="#8AA4C8" {...st} />
      <Path d="M40 22 L58 52 L52 88 H60 L40 22 Z" fill="#6E89B0" />
      <Path d="M6 88 L40 22 L58 52 L67 38 L94 88 Z" fill="none" {...st} />
      <Path d="M40 22 L31 40 L37 37 L42 43 L47 36 L50 38 Z" fill={C.white} {...thin} />
      <Path d="M67 38 L61 49 L66 47 L70 51 L74 46 Z" fill={C.white} {...thin} />
      <Path d="M4 90 Q28 72 50 80 Q72 70 96 90 Z" fill={C.green} {...st} />
    </G>
  );
}

function Triangle() {
  return (
    <G>
      <Path
        d="M50 14 Q55 14 57 19 L88 78 Q90 85 83 85 L17 85 Q10 85 12 78 L43 19 Q45 14 50 14 Z"
        fill={C.red}
        {...st}
      />
      <Shine d="M44 28 L26 66" w={4.5} />
    </G>
  );
}

function SquareBlock() {
  return (
    <G>
      <Path d="M16 30 L50 44 L50 90 L16 76 Z" fill={C.blue} {...st} />
      <Path d="M50 44 L84 30 L84 76 L50 90 Z" fill="#2F6FD0" {...st} />
      <Path d="M50 14 L84 30 L50 44 L16 30 Z" fill={C.blueLight} {...st} />
      <Polygon points={starPoints(33, 61, 9, 4)} fill={C.yellow} {...thin} transform="skewY(22) translate(0 -13)" />
      <Circle cx={67} cy={60} r={7} fill={C.cream} {...thin} />
    </G>
  );
}

function Star() {
  return (
    <G>
      <Polygon points={starPoints(50, 54, 42, 19)} fill={C.yellow} {...st} strokeWidth={4} />
      <Polygon points={starPoints(50, 54, 24, 11)} fill={C.goldLight} />
      <Eye x={42} y={54} r={3} />
      <Eye x={58} y={54} r={3} />
      <Path d="M45 62 Q50 67 55 62" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Goat() {
  return (
    <G>
      <Mirror>
        <Path d="M40 32 Q30 8 14 16 Q28 18 33 36 Z" fill={C.khaki} {...st} />
        <Ellipse cx={26} cy={46} rx={11} ry={5.5} fill="#F4EEE6" {...st} transform="rotate(18 26 46)" />
      </Mirror>
      <Path d="M44 74 L50 94 L56 74 Z" fill="#E8DFD3" {...st} />
      <Path d="M34 34 Q50 24 66 34 L62 72 Q50 84 38 72 Z" fill="#F4EEE6" {...st} />
      <Ellipse cx={50} cy={70} rx={8} ry={6} fill={C.pinkLight} {...thin} />
      <Path d="M47 69 h0 M53 69 h0" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <Eye x={43} y={48} />
      <Eye x={57} y={48} />
    </G>
  );
}

function Diamond() {
  return (
    <G>
      <Path d="M30 20 H70 L90 42 L50 90 L10 42 Z" fill="#7FD3F5" {...st} />
      <Path d="M30 20 H70 L90 42 H10 Z" fill="#B8EBFF" {...st} />
      <Path d="M10 42 H90 M30 20 L40 42 L50 20 L60 42 L70 20 M40 42 L50 90 L60 42" stroke={INK} strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Path d="M40 42 L50 90 L60 42 Z" fill="#A6E4FF" opacity={0.7} />
      <Sparkle x={24} y={30} s={5} />
      <Sparkle x={78} y={64} s={6} />
    </G>
  );
}

// ─── Puzzle Lagoon ───────────────────────────────────────────────────────────

function PuzzlePiece() {
  return (
    <G>
      <Path
        d="M22 32 H40 C36 22 42 14 50 14 C58 14 64 22 60 32 H78 V48 C88 44 94 50 94 57 C94 64 88 70 78 66 V84 H22 V66 C30 70 37 64 37 57 C37 50 30 44 22 48 Z"
        fill={C.teal}
        {...st}
      />
      <Shine d="M28 40 V58" w={4} />
      <Shine d="M46 22 Q48 18 52 18" w={3} />
    </G>
  );
}

function SeaTurtle() {
  return (
    <G>
      <Mirror>
        <Ellipse cx={24} cy={38} rx={15} ry={7} fill="#9ED39A" {...st} transform="rotate(-30 24 38)" />
        <Ellipse cx={30} cy={78} rx={10} ry={5.5} fill="#9ED39A" {...st} transform="rotate(35 30 78)" />
      </Mirror>
      <Circle cx={50} cy={20} r={11} fill="#9ED39A" {...st} />
      <Eye x={45} y={18} r={2.6} />
      <Eye x={55} y={18} r={2.6} />
      <Ellipse cx={50} cy={56} rx={27} ry={30} fill={C.greenDark} {...st} />
      <Path d="M50 40 L60 47 L60 61 L50 68 L40 61 L40 47 Z" fill="#6FB86A" {...thin} />
      <Path d="M50 26 V40 M60 47 L74 40 M60 61 L74 68 M50 68 V86 M40 61 L26 68 M40 47 L26 40" stroke={INK} strokeWidth={2} />
      <Shine d="M33 40 Q36 32 42 30" />
    </G>
  );
}

function TropicalFish() {
  return (
    <G>
      <Path d="M70 50 L93 32 L90 68 Z" fill={C.orange} {...st} />
      <Path d="M30 32 Q48 12 64 34 Z" fill={C.orange} {...st} />
      <Ellipse cx={46} cy={50} rx={30} ry={21} fill={C.orange} {...st} />
      <Path d="M36 31 Q44 50 36 69 L45 70 Q53 50 45 30 Z" fill={C.white} {...thin} />
      <Path d="M58 33 Q65 50 58 67 L64 65 Q70 50 64 35 Z" fill={C.white} {...thin} />
      <Path d="M44 72 L52 84 L56 70 Z" fill={C.orange} {...st} />
      <Eye x={26} y={46} r={3.6} />
      <Path d="M17 55 Q20 57 23 55" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
    </G>
  );
}

function PictureFrame() {
  return (
    <G>
      <Rect x={10} y={16} width={80} height={68} rx={4} fill={C.gold} {...st} />
      <Rect x={21} y={27} width={58} height={46} fill="#BFE8FF" {...thin} />
      <Circle cx={64} cy={40} r={6} fill={C.yellow} {...thin} />
      <Path d="M21 64 L36 46 L48 58 L56 50 L79 66 V73 H21 Z" fill={C.green} {...thin} />
      <Rect x={14} y={20} width={72} height={4} rx={2} fill={C.goldLight} opacity={0.8} />
      {[
        [10, 16],
        [90, 16],
        [10, 84],
        [90, 84],
      ].map(([x, y]) => (
        <Circle key={`${x}${y}`} cx={x} cy={y} r={4.5} fill={C.goldLight} {...thin} />
      ))}
    </G>
  );
}

function Octopus() {
  const legs = ['M30 56 Q16 72 26 86', 'M42 62 Q36 82 46 90', 'M58 62 Q64 82 54 90', 'M70 56 Q84 72 74 86'];
  return (
    <G>
      {legs.map((d) => (
        <Tube key={d} d={d} c={C.purple} w={9} />
      ))}
      <Path d="M22 56 C18 26 34 12 50 12 C66 12 82 26 78 56 C70 66 30 66 22 56 Z" fill={C.purple} {...st} />
      <Circle cx={62} cy={24} r={4} fill={C.purpleLight} />
      <Circle cx={68} cy={34} r={2.5} fill={C.purpleLight} />
      <Circle cx={40} cy={40} r={6} fill={C.white} {...thin} />
      <Circle cx={60} cy={40} r={6} fill={C.white} {...thin} />
      <Eye x={41} y={41} r={3} />
      <Eye x={59} y={41} r={3} />
      <Path d="M44 51 Q50 56 56 51" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Circle cx={33} cy={50} r={3.5} fill={C.pink} opacity={0.8} />
      <Circle cx={67} cy={50} r={3.5} fill={C.pink} opacity={0.8} />
    </G>
  );
}

function GlowingStar() {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = (r: number) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(52 + Math.sin(a) * r).toFixed(1)}`;
    return <Path key={i} d={`M${p(38)} L${p(47)}`} stroke={C.gold} strokeWidth={4} strokeLinecap="round" />;
  });
  return (
    <G>
      <Circle cx={50} cy={52} r={36} fill={C.goldLight} opacity={0.55} />
      {rays}
      <Polygon points={starPoints(50, 53, 33, 15)} fill={C.gold} {...st} strokeWidth={3.5} />
      <Polygon points={starPoints(50, 53, 18, 8)} fill={C.goldLight} />
      <Sparkle x={82} y={20} s={6} />
      <Sparkle x={16} y={78} s={5} />
    </G>
  );
}

// ─── Outer Space ─────────────────────────────────────────────────────────────

function Rocket() {
  return (
    <G>
      <Path d="M39 70 Q50 100 61 70 Z" fill={C.orange} {...st} />
      <Path d="M44 70 Q50 88 56 70 Z" fill={C.yellow} />
      <Mirror>
        <Path d="M35 52 L18 72 L20 82 L35 72 Z" fill={C.red} {...st} />
      </Mirror>
      <Path d="M50 8 C67 20 69 44 66 72 H34 C31 44 33 20 50 8 Z" fill={C.white} {...st} />
      <Path d="M50 8 C58 14 62 22 64 30 H36 C38 22 42 14 50 8 Z" fill={C.red} {...st} />
      <Circle cx={50} cy={46} r={10} fill={C.teal} {...st} />
      <Circle cx={50} cy={46} r={6} fill={C.glass} {...thin} />
      <Rect x={46} y={60} width={8} height={12} fill={C.red} {...thin} />
      <Shine d="M40 36 Q38 50 40 62" />
    </G>
  );
}

function Astronaut() {
  return (
    <G>
      <Rect x={22} y={48} width={56} height={30} rx={8} fill={C.stone} {...st} />
      <Tube d="M30 60 L18 76" c={C.white} w={10} />
      <Tube d="M70 60 L82 76" c={C.white} w={10} />
      <Rect x={33} y={52} width={34} height={38} rx={12} fill={C.white} {...st} />
      <Rect x={40} y={60} width={20} height={12} rx={3} fill={C.cream} {...thin} />
      <Circle cx={45} cy={66} r={2.2} fill={C.red} />
      <Circle cx={51} cy={66} r={2.2} fill={C.teal} />
      <Circle cx={56} cy={66} r={1.8} fill={C.yellow} />
      <Circle cx={50} cy={34} r={22} fill={C.white} {...st} />
      <Ellipse cx={50} cy={36} rx={15} ry={12} fill={C.navy} {...st} />
      <Path d="M40 32 Q44 27 51 27" stroke={C.white} strokeWidth={3} opacity={0.8} fill="none" strokeLinecap="round" />
      <Circle cx={57} cy={41} r={2} fill={C.white} opacity={0.6} />
      <Line x1={66} y1={18} x2={72} y2={8} {...thin} />
      <Circle cx={72} cy={8} r={3} fill={C.red} {...thin} />
    </G>
  );
}

function RingedPlanet() {
  return (
    <G transform="rotate(-16 50 50)">
      <Ellipse cx={50} cy={50} rx={44} ry={12} stroke={INK} strokeWidth={9} fill="none" />
      <Ellipse cx={50} cy={50} rx={44} ry={12} stroke="#EBD7A8" strokeWidth={5} fill="none" />
      <Circle cx={50} cy={50} r={25} fill="#F4B860" {...st} />
      <Path d="M27 42 Q50 46 73 42 M26 54 Q50 58 74 54" stroke="#D98E3A" strokeWidth={4} fill="none" />
      <Path d="M6 50 A44 12 0 0 0 94 50" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M6 50 A44 12 0 0 0 94 50" stroke="#EBD7A8" strokeWidth={5} fill="none" strokeLinecap="round" />
      <Shine d="M36 34 Q42 29 50 28" />
    </G>
  );
}

function CrescentMoon() {
  return (
    <G>
      <Path
        d="M60 10 C30 12 14 42 24 68 C34 92 68 96 88 74 C62 78 42 60 42 38 C42 26 50 16 60 10 Z"
        fill={C.yellow}
        {...st}
        strokeWidth={3.5}
      />
      <Path d="M44 22 C32 32 28 50 34 64" stroke={C.goldLight} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Circle cx={36} cy={74} r={3} fill={C.gold} />
      <Circle cx={30} cy={48} r={2} fill={C.gold} />
      <Sparkle x={74} y={24} s={7} c={C.goldLight} />
      <Sparkle x={86} y={46} s={4} c={C.goldLight} />
    </G>
  );
}

function Comet() {
  return (
    <G>
      <Path d="M56 22 Q28 50 8 94 Q40 72 82 48 Z" fill={C.glass} {...st} />
      <Path d="M58 30 Q38 52 22 82 Q46 66 74 48 Z" fill="#D6F4FF" />
      <Circle cx={68} cy={34} r={17} fill={C.yellow} {...st} />
      <Circle cx={64} cy={30} r={7} fill={C.goldLight} />
      <Sparkle x={86} y={12} s={5} />
      <Sparkle x={30} y={30} s={4} />
    </G>
  );
}

function MilkyWay() {
  return (
    <G>
      <Rect x={8} y={8} width={84} height={84} rx={20} fill="#22285A" {...st} />
      <Circle cx={50} cy={50} r={22} fill="#4B4F9C" opacity={0.6} />
      <Path
        d="M46 50 A4 4 0 1 1 54 50 A8 8 0 1 1 38 50 A14 14 0 1 1 66 52 A21 21 0 1 1 26 46"
        stroke={C.purpleLight}
        strokeWidth={5}
        fill="none"
        strokeLinecap="round"
        opacity={0.9}
      />
      <Circle cx={50} cy={50} r={5} fill={C.white} />
      {[
        [20, 22, 1.8],
        [78, 20, 2.2],
        [82, 74, 1.6],
        [22, 78, 2],
        [64, 30, 1.4],
        [32, 64, 1.4],
      ].map(([x, y, r]) => (
        <Circle key={`${x}${y}`} cx={x} cy={y} r={r} fill={C.white} />
      ))}
      <Sparkle x={74} y={42} s={4.5} c={C.goldLight} />
    </G>
  );
}

function Satellite() {
  const panel = (x: number) => (
    <G>
      <Rect x={x} y={40} width={28} height={20} fill={C.blue} {...st} />
      <Path d={`M${x + 9.3} 40 V60 M${x + 18.6} 40 V60 M${x} 50 H${x + 28}`} stroke={C.navy} strokeWidth={1.6} />
    </G>
  );
  return (
    <G>
      <Path d="M36 50 H64" stroke={INK} strokeWidth={4} />
      {panel(6)}
      {panel(66)}
      <Rect x={38} y={36} width={24} height={28} rx={3} fill={C.gold} {...st} />
      <Path d="M42 42 H58 M42 50 H58" stroke="#C9921B" strokeWidth={2} />
      <Path d="M40 36 Q50 22 60 36 Z" fill={C.stone} {...st} />
      <Line x1={50} y1={28} x2={50} y2={14} {...thin} />
      <Circle cx={50} cy={13} r={3} fill={C.red} {...thin} />
    </G>
  );
}

// ─── Number Bridge ───────────────────────────────────────────────────────────

function Bridge() {
  return (
    <G>
      <Rect x={4} y={70} width={92} height={22} rx={6} fill={C.sea} {...st} />
      <Waves y={84} c="#A9DDF7" />
      <Path d="M6 40 H94 V76 H82 C82 60 68 52 50 52 C32 52 18 60 18 76 H6 Z" fill="#E07A4B" {...st} />
      <Path d="M8 44 H92" stroke="#F4A27A" strokeWidth={3} strokeLinecap="round" />
      <Path d="M30 54 V44 M50 52 V44 M70 54 V44" stroke="#B85A30" strokeWidth={2} />
      <Rect x={4} y={34} width={92} height={7} rx={3} fill={C.woodDark} {...st} />
      {[12, 30, 50, 70, 88].map((x) => (
        <Rect key={x} x={x - 2.5} y={26} width={5} height={9} rx={1.5} fill={C.woodDark} {...thin} />
      ))}
    </G>
  );
}

function Abacus() {
  const rows = [
    { y: 34, beads: [C.red, C.red, C.orange], at: 24 },
    { y: 50, beads: [C.yellow, C.yellow, C.green, C.green], at: 24 },
    { y: 66, beads: [C.teal, C.blue], at: 24 },
  ];
  return (
    <G>
      <Rect x={10} y={16} width={80} height={68} rx={6} fill={C.wood} {...st} />
      <Rect x={18} y={24} width={64} height={52} rx={3} fill={C.cream} {...thin} />
      {rows.map((r) => (
        <G key={r.y}>
          <Line x1={18} y1={r.y} x2={82} y2={r.y} stroke={C.woodDark} strokeWidth={2.5} />
          {r.beads.map((c, i) => (
            <Ellipse key={i} cx={r.at + i * 11} cy={r.y} rx={5.5} ry={6} fill={c} {...thin} />
          ))}
        </G>
      ))}
      <Rect x={6} y={82} width={14} height={8} rx={3} fill={C.woodDark} {...thin} />
      <Rect x={80} y={82} width={14} height={8} rx={3} fill={C.woodDark} {...thin} />
    </G>
  );
}

function Dice() {
  return (
    <G>
      <Path d="M16 32 L50 46 L50 90 L16 76 Z" fill="#F1F1F6" {...st} />
      <Path d="M50 46 L84 32 L84 76 L50 90 Z" fill="#DCDDE8" {...st} />
      <Path d="M50 16 L84 32 L50 46 L16 32 Z" fill={C.white} {...st} />
      <Ellipse cx={50} cy={31} rx={6} ry={3.6} fill={C.red} />
      <Ellipse cx={25} cy={46} rx={3.2} ry={4} fill={INK} />
      <Ellipse cx={33} cy={61} rx={3.2} ry={4} fill={INK} />
      <Ellipse cx={41} cy={76} rx={3.2} ry={4} fill={INK} />
      <Ellipse cx={60} cy={56} rx={3.2} ry={4} fill={INK} />
      <Ellipse cx={74} cy={66} rx={3.2} ry={4} fill={INK} />
    </G>
  );
}

function Ladybug() {
  return (
    <G>
      <Mirror>
        <Path d="M24 50 L12 46 M22 64 L10 66 M28 78 L18 86" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        <Path d="M44 14 Q40 6 34 6" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Circle cx={34} cy={6} r={2.6} fill={INK} />
      </Mirror>
      <Circle cx={50} cy={24} r={12} fill="#3A2A2A" {...st} />
      <Circle cx={50} cy={58} r={32} fill={C.red} {...st} />
      <Line x1={50} y1={28} x2={50} y2={90} {...st} />
      {[
        [36, 46, 5],
        [64, 46, 5],
        [32, 66, 4.5],
        [68, 66, 4.5],
        [42, 80, 3.5],
        [58, 80, 3.5],
      ].map(([x, y, r]) => (
        <Circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#3A2A2A" />
      ))}
      <Circle cx={45} cy={21} r={2.6} fill={C.white} />
      <Circle cx={55} cy={21} r={2.6} fill={C.white} />
      <Shine d="M28 44 Q30 36 38 32" />
    </G>
  );
}

function NumberBlocks() {
  const block = (x: number, y: number, fill: string, n: string) => (
    <G>
      <Rect x={x} y={y} width={30} height={30} rx={4} fill={fill} {...st} />
      <Rect x={x + 3} y={y + 3} width={24} height={4} rx={2} fill={C.white} opacity={0.45} />
      <SvgText x={x + 15} y={y + 24} fontSize={22} fontFamily="Nunito_900Black" fill={C.white} stroke={INK} strokeWidth={1.4} textAnchor="middle">
        {n}
      </SvgText>
    </G>
  );
  return (
    <G>
      {block(18, 58, C.red, '1')}
      {block(52, 58, C.blue, '2')}
      {block(35, 26, C.green, '3')}
    </G>
  );
}

function Trophy() {
  return (
    <G>
      <Path d="M30 24 Q12 24 14 38 Q16 50 32 50" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M30 24 Q12 24 14 38 Q16 50 32 50" stroke={C.gold} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Path d="M70 24 Q88 24 86 38 Q84 50 68 50" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M70 24 Q88 24 86 38 Q84 50 68 50" stroke={C.gold} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Rect x={43} y={60} width={14} height={14} fill={C.gold} {...st} />
      <Rect x={28} y={74} width={44} height={14} rx={3} fill={C.woodDark} {...st} />
      <Rect x={38} y={78} width={24} height={5} rx={2} fill={C.goldLight} />
      <Path d="M28 16 H72 V34 C72 52 62 62 50 62 C38 62 28 52 28 34 Z" fill={C.gold} {...st} />
      <Polygon points={starPoints(50, 37, 10, 4.5)} fill={C.goldLight} {...thin} />
      <Shine d="M34 24 V38" />
    </G>
  );
}

// ─── Pattern Rocks ───────────────────────────────────────────────────────────

function SteppingStones() {
  return (
    <G>
      <Ellipse cx={50} cy={58} rx={45} ry={32} fill={C.sea} {...st} />
      <Path d="M18 48 q5 -4 10 0 M64 80 q5 -4 10 0" stroke="#A9DDF7" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Ellipse cx={28} cy={72} rx={13} ry={8} fill={C.stoneDark} {...st} />
      <Ellipse cx={51} cy={58} rx={12} ry={7.5} fill={C.stone} {...st} />
      <Ellipse cx={72} cy={44} rx={11} ry={7} fill={C.stoneDark} {...st} />
      <Path d="M22 69 Q27 66 32 67 M46 55 Q50 53 54 54 M67 42 Q71 40 75 41" stroke={C.white} strokeWidth={2.5} opacity={0.7} fill="none" strokeLinecap="round" />
      <Path d="M78 66 a8 6 0 1 0 0.1 0 Z" fill={C.green} {...thin} />
    </G>
  );
}

function Frog() {
  return (
    <G>
      <Ellipse cx={30} cy={86} rx={12} ry={6} fill={C.green} {...st} />
      <Ellipse cx={70} cy={86} rx={12} ry={6} fill={C.green} {...st} />
      <Ellipse cx={50} cy={64} rx={32} ry={24} fill={C.green} {...st} />
      <Ellipse cx={50} cy={72} rx={18} ry={13} fill={C.greenLight} />
      <Circle cx={33} cy={38} r={13} fill={C.green} {...st} />
      <Circle cx={67} cy={38} r={13} fill={C.green} {...st} />
      <Circle cx={33} cy={38} r={8} fill={C.white} {...thin} />
      <Circle cx={67} cy={38} r={8} fill={C.white} {...thin} />
      <Eye x={34} y={39} r={4} />
      <Eye x={66} y={39} r={4} />
      <Path d="M36 58 Q50 68 64 58" stroke={INK} strokeWidth={2.8} fill="none" strokeLinecap="round" />
      <Circle cx={28} cy={58} r={4} fill={C.pink} opacity={0.7} />
      <Circle cx={72} cy={58} r={4} fill={C.pink} opacity={0.7} />
    </G>
  );
}

function Zebra() {
  return (
    <G>
      <Mirror>
        <Ellipse cx={32} cy={22} rx={6} ry={13} fill={C.white} {...st} transform="rotate(-22 32 22)" />
        <Ellipse cx={32} cy={23} rx={2.5} ry={7} fill="#5B5B66" transform="rotate(-22 32 23)" />
        <Path d="M33 40 Q39 42 42 38 M34 52 Q40 55 43 51 M36 64 Q41 66 43 63" stroke="#2D2D35" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      </Mirror>
      <Path d="M32 30 Q50 18 68 30 L62 74 Q50 82 38 74 Z" fill={C.white} {...st} />
      <Mirror>
        <Path d="M34 38 Q40 41 43 36 M35 50 Q41 53 44 49 M37 62 Q42 64 44 61" stroke="#2D2D35" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      </Mirror>
      <Path d="M44 24 Q50 30 56 24" stroke="#2D2D35" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Rect x={42} y={6} width={16} height={18} rx={7} fill="#2D2D35" {...thin} />
      <Path d="M43 12 H57 M43 18 H57" stroke={C.white} strokeWidth={2.5} />
      <Ellipse cx={50} cy={76} rx={14} ry={11} fill="#6B6B78" {...st} />
      <Circle cx={45} cy={76} r={2} fill={INK} />
      <Circle cx={55} cy={76} r={2} fill={INK} />
      <Eye x={40} y={46} />
      <Eye x={60} y={46} />
    </G>
  );
}

function Snake() {
  const body = 'M64 28 C44 20 30 36 46 48 C62 60 72 68 58 80 C46 90 26 86 16 76';
  return (
    <G>
      <Path d="M86 26 L94 22 M90 24 L94 28" stroke={C.red} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M84 25 H90" stroke={C.red} strokeWidth={2.5} strokeLinecap="round" />
      <Tube d={body} c={C.green} w={13} />
      <Path d={body} stroke={C.yellow} strokeWidth={4} strokeDasharray="1 11" fill="none" strokeLinecap="round" />
      <Ellipse cx={72} cy={25} rx={14} ry={11} fill={C.green} {...st} />
      <Eye x={72} y={21} r={3.2} />
      <Path d="M78 30 Q82 31 85 28" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Dragon() {
  return (
    <G>
      <Tube d="M70 78 Q92 84 90 64" c={C.green} w={9} />
      <Path d="M88 60 L96 52 L84 54 Z" fill={C.orange} {...thin} />
      <Path d="M60 44 L86 18 L84 34 L96 32 L82 52 Z" fill={C.tealLight} {...st} />
      <Ellipse cx={54} cy={64} rx={24} ry={24} fill={C.green} {...st} />
      <Ellipse cx={48} cy={70} rx={13} ry={15} fill={C.goldLight} {...thin} />
      <Path d="M42 64 H54 M41 72 H55 M43 80 H53" stroke={C.khaki} strokeWidth={2} />
      <Ellipse cx={40} cy={88} rx={9} ry={5} fill={C.green} {...st} />
      <Ellipse cx={64} cy={88} rx={9} ry={5} fill={C.green} {...st} />
      <Path d="M58 40 L62 32 L66 42 Z M68 46 L74 40 L74 52 Z" fill={C.orange} {...thin} />
      <Path d="M30 22 L26 10 L36 18 Z M42 20 L44 8 L48 20 Z" fill={C.orange} {...thin} />
      <Circle cx={38} cy={34} r={16} fill={C.green} {...st} />
      <Ellipse cx={24} cy={42} rx={12} ry={9} fill={C.green} {...st} />
      <Circle cx={18} cy={40} r={1.6} fill={INK} />
      <Circle cx={24} cy={39} r={1.6} fill={INK} />
      <Eye x={40} y={30} r={3.6} />
      <Path d="M18 48 Q24 51 30 48" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Sparkle x={14} y={18} s={5} c={C.goldLight} />
    </G>
  );
}

// ─── Memory Forest ───────────────────────────────────────────────────────────

function Fox() {
  return (
    <G>
      <Mirror>
        <Path d="M24 50 L18 12 L44 36 Z" fill={C.orange} {...st} />
        <Path d="M26 40 L23 22 L36 34 Z" fill="#7A3E1A" />
      </Mirror>
      <Path d="M18 40 Q50 26 82 40 Q84 64 50 86 Q16 64 18 40 Z" fill={C.orange} {...st} />
      <Path d="M20 54 Q36 60 50 86 Q30 76 20 54 Z" fill={C.white} {...thin} />
      <Path d="M80 54 Q64 60 50 86 Q70 76 80 54 Z" fill={C.white} {...thin} />
      <Circle cx={50} cy={80} r={4.5} fill={INK} />
      <Eye x={38} y={54} r={3.4} />
      <Eye x={62} y={54} r={3.4} />
    </G>
  );
}

function Mushroom() {
  return (
    <G>
      <Path d="M38 54 Q35 80 40 90 H60 Q65 80 62 54 Z" fill={C.cream} {...st} />
      <Path d="M10 56 C10 30 28 14 50 14 C72 14 90 30 90 56 Q50 66 10 56 Z" fill={C.red} {...st} />
      <Ellipse cx={34} cy={34} rx={7} ry={5} fill={C.white} />
      <Ellipse cx={58} cy={26} rx={6} ry={4} fill={C.white} />
      <Ellipse cx={70} cy={44} rx={6} ry={5} fill={C.white} />
      <Ellipse cx={46} cy={48} rx={5} ry={4} fill={C.white} />
      <Ellipse cx={20} cy={50} rx={4} ry={3} fill={C.white} />
      <Path d="M24 90 Q50 84 76 90" stroke={C.green} strokeWidth={5} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Owl() {
  return (
    <G>
      <Rect x={14} y={84} width={72} height={8} rx={4} fill={C.woodDark} {...st} />
      <Mirror>
        <Path d="M24 26 L26 8 L38 20 Z" fill="#8A5A2E" {...st} />
        <Ellipse cx={23} cy={60} rx={8} ry={18} fill="#7A4E28" {...st} transform="rotate(10 23 60)" />
      </Mirror>
      <Ellipse cx={50} cy={54} rx={28} ry={34} fill="#A0703F" {...st} />
      <Ellipse cx={50} cy={66} rx={16} ry={18} fill={C.khaki} {...thin} />
      <Path d="M44 62 l3 3 l3 -3 l3 3 l3 -3 M44 72 l3 3 l3 -3 l3 3 l3 -3" stroke="#A0703F" strokeWidth={2} fill="none" />
      <Circle cx={38} cy={40} r={12} fill={C.cream} {...thin} />
      <Circle cx={62} cy={40} r={12} fill={C.cream} {...thin} />
      <Eye x={38} y={40} r={6} />
      <Eye x={62} y={40} r={6} />
      <Path d="M45 48 H55 L50 56 Z" fill={C.orange} {...thin} />
      <Path d="M40 86 v-4 M44 86 v-4 M56 86 v-4 M60 86 v-4" stroke={C.orange} strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

function GoldenKey() {
  return (
    <G transform="rotate(-35 50 50)">
      <Path
        d="M8 50 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 Z M17 50 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z"
        fill={C.gold}
        fillRule="evenodd"
        {...st}
      />
      <Rect x={41} y={45} width={50} height={10} rx={3} fill={C.gold} {...st} />
      <Rect x={70} y={54} width={8} height={12} rx={2} fill={C.gold} {...st} />
      <Rect x={82} y={54} width={8} height={16} rx={2} fill={C.gold} {...st} />
      <Path d="M44 48 H86" stroke={C.goldLight} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M14 42 Q18 36 24 35" stroke={C.goldLight} strokeWidth={3} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Crown() {
  return (
    <G>
      <Path d="M14 74 L16 28 L33 50 L50 20 L67 50 L84 28 L86 74 Z" fill={C.gold} {...st} />
      <Rect x={12} y={68} width={76} height={18} rx={4} fill="#E0A21E" {...st} />
      <Circle cx={30} cy={77} r={4.5} fill={C.red} {...thin} />
      <Circle cx={50} cy={77} r={5} fill={C.teal} {...thin} />
      <Circle cx={70} cy={77} r={4.5} fill={C.blue} {...thin} />
      {[
        [16, 26],
        [50, 18],
        [84, 26],
      ].map(([x, y]) => (
        <Circle key={x} cx={x} cy={y} r={5} fill={C.goldLight} {...thin} />
      ))}
      <Shine d="M24 44 L22 62" />
    </G>
  );
}

// ─── Sorting Beach ───────────────────────────────────────────────────────────

function Seashell() {
  const clip = `shell${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const shell = 'M50 86 L14 52 C12 28 32 14 50 14 C68 14 88 28 86 52 Z';
  const ridges = [-48, -29, -10, 10, 29, 48].map((deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `M50 84 L${(50 + Math.cos(a) * 80).toFixed(1)} ${(84 + Math.sin(a) * 80).toFixed(1)}`;
  });
  return (
    <G>
      <Defs>
        <ClipPath id={clip}>
          <Path d={shell} />
        </ClipPath>
      </Defs>
      <Path d="M40 78 L36 92 H64 L60 78 Z" fill="#F6A58C" {...st} />
      <Path d={shell} fill="#FFC3AD" />
      <G clipPath={`url(#${clip})`}>
        {ridges.map((d) => (
          <Path key={d} d={d} stroke="#E98466" strokeWidth={2.5} />
        ))}
      </G>
      <Path d={shell} fill="none" {...st} />
      <Shine d="M24 38 Q28 26 38 21" />
    </G>
  );
}

function Crab() {
  return (
    <G>
      <Mirror>
        <Path d="M30 64 L16 72 M32 70 L20 82 M38 74 L30 88" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Path d="M30 64 L16 72 M32 70 L20 82 M38 74 L30 88" stroke={C.red} strokeWidth={3.5} strokeLinecap="round" />
        <Tube d="M28 54 L18 40" c={C.red} w={6} />
        <Path d="M8 36 C4 22 20 14 26 24 L18 30 L24 36 C18 44 10 44 8 36 Z" fill={C.red} {...st} />
        <Line x1={42} y1={46} x2={40} y2={30} {...st} />
        <Circle cx={40} cy={28} r={6} fill={C.white} {...thin} />
        <Eye x={40} y={29} r={3} />
      </Mirror>
      <Ellipse cx={50} cy={60} rx={28} ry={18} fill={C.red} {...st} />
      <Path d="M40 64 Q50 70 60 64" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Shine d="M30 54 Q36 46 46 45" />
    </G>
  );
}

function Sailboat() {
  return (
    <G>
      <Waves y={88} />
      <Line x1={50} y1={12} x2={50} y2={66} {...st} />
      <Path d="M50 10 L64 14 L50 18 Z" fill={C.red} {...thin} />
      <Path d="M54 20 L54 60 L84 60 Z" fill={C.white} {...st} />
      <Path d="M46 24 L46 60 L20 60 Z" fill={C.teal} {...st} />
      <Path d="M12 66 H88 L76 82 H24 Z" fill={C.orange} {...st} />
      <Path d="M18 71 H82" stroke={C.orangeLight} strokeWidth={3} strokeLinecap="round" />
    </G>
  );
}

function Dolphin() {
  return (
    <G>
      <Path d="M16 66 L4 56 L8 72 L2 84 L20 74 Z" fill="#5A93C9" {...st} />
      <Path d="M46 34 L40 18 L58 31 Z" fill="#5A93C9" {...st} />
      <Path
        d="M10 72 C20 44 50 28 76 34 Q86 36 94 42 Q84 47 76 47 C60 53 40 58 22 74 Z"
        fill="#6FA8DC"
        {...st}
      />
      <Path d="M36 58 C52 50 66 48 78 47 C66 56 50 60 36 58 Z" fill="#DDEEFF" />
      <Path d="M52 54 L46 66 L60 56 Z" fill="#5A93C9" {...thin} />
      <Eye x={72} y={39} r={2.8} />
      <Path d="M80 45 Q84 46 88 44" stroke={INK} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Waves y={90} />
      <Circle cx={30} cy={84} r={2.5} fill="#A9DDF7" />
      <Circle cx={22} cy={80} r={2} fill="#A9DDF7" />
    </G>
  );
}

function Beach() {
  return (
    <G>
      <Circle cx={80} cy={20} r={9} fill={C.yellow} {...st} />
      <Path d="M4 66 Q50 58 96 66 V92 H4 Z" fill={C.sea} {...st} />
      <Path d="M4 76 Q40 66 96 82 V92 H4 Z" fill="#F7D79A" {...st} />
      <Line x1={42} y1={30} x2={50} y2={84} {...st} />
      <Path d="M14 40 Q34 8 66 22 Q60 28 52 30 Q46 30 40 34 Q32 34 26 38 Q20 38 14 40 Z" fill={C.red} {...st} />
      <Path d="M40 34 Q42 18 66 22 Q60 28 52 30 Q46 30 40 34 Z" fill={C.white} {...thin} />
      <Path d="M14 40 Q20 24 40 16 Q30 26 26 38 Q20 38 14 40 Z" fill={C.white} {...thin} />
      <Path d="M68 84 a6 4 0 1 0 0.1 0" fill={C.orangeLight} {...thin} />
    </G>
  );
}

// ─── Lookout Tower (logic) ───────────────────────────────────────────────────

function Telescope() {
  return (
    <G>
      <Tube d="M50 50 L30 92" c={C.woodDark} w={4} />
      <Tube d="M50 50 L70 92" c={C.woodDark} w={4} />
      <Tube d="M50 50 L50 92" c={C.wood} w={4} />
      <G transform="rotate(-25 50 40)">
        <Rect x={10} y={34} width={12} height={12} rx={2} fill={C.navy} {...st} />
        <Rect x={20} y={31} width={54} height={18} rx={4} fill={C.teal} {...st} />
        <Rect x={72} y={26} width={14} height={28} rx={3} fill={C.orange} {...st} />
        <Path d="M38 31 V49 M56 31 V49" stroke={C.gold} strokeWidth={3} />
        <Shine d="M26 36 H66" />
      </G>
    </G>
  );
}

function Compass() {
  return (
    <G>
      <Circle cx={50} cy={50} r={39} fill={C.gold} {...st} />
      <Circle cx={50} cy={50} r={30} fill={C.cream} {...thin} />
      <Path d="M50 22 V28 M50 72 V78 M22 50 H28 M72 50 H78" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M50 24 L58 50 L42 50 Z" fill={C.red} {...thin} />
      <Path d="M50 76 L58 50 L42 50 Z" fill={C.stone} {...thin} />
      <Circle cx={50} cy={50} r={4} fill={C.gold} {...thin} />
      <Circle cx={50} cy={10} r={5} fill={C.goldLight} {...thin} />
      <Shine d="M24 36 Q30 22 44 18" />
    </G>
  );
}

function TreasureMap() {
  return (
    <G>
      <Path d="M12 22 L37 15 L63 23 L88 16 V78 L63 85 L37 77 L12 84 Z" fill="#F6E2B3" {...st} />
      <Path d="M37 15 V77 L63 85 V23 Z" fill="#E9CF95" />
      <Path d="M12 22 L37 15 L63 23 L88 16 V78 L63 85 L37 77 L12 84 Z" fill="none" {...st} />
      <Path d="M22 34 q4 -3 8 0 M70 64 q4 -3 8 0" stroke={C.sea} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M48 44 C54 36 70 38 72 48 C74 58 60 62 52 58 C44 54 44 48 48 44 Z" fill={C.green} {...thin} />
      <Path d="M20 70 C28 60 40 66 46 56 C50 50 56 52 60 50" stroke={C.red} strokeWidth={2.6} strokeDasharray="4 4" fill="none" strokeLinecap="round" />
      <Path d="M56 46 L64 54 M64 46 L56 54" stroke={C.red} strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}

function Eagle() {
  return (
    <G>
      <Mirror>
        <Path d="M42 48 C30 32 14 32 4 40 L14 46 L6 52 L18 56 L12 63 L28 63 C34 63 40 60 43 58 Z" fill="#7A4E28" {...st} />
        <Path d="M10 44 L22 46 M12 54 L24 54" stroke="#9B6A3C" strokeWidth={2} strokeLinecap="round" />
      </Mirror>
      <Path d="M42 74 L38 90 H62 L58 74 Z" fill={C.white} {...st} />
      <Ellipse cx={50} cy={58} rx={14} ry={22} fill="#8A5A2E" {...st} />
      <Path d="M44 90 v4 M48 90 v4 M52 90 v4 M56 90 v4" stroke={C.yellow} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={50} cy={32} r={13} fill={C.white} {...st} />
      <Path d="M44 34 H56 L50 46 Z" fill={C.yellow} {...thin} />
      <Eye x={44} y={29} r={2.8} />
      <Eye x={56} y={29} r={2.8} />
      <Path d="M40 25 L47 27 M60 25 L53 27" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
    </G>
  );
}

// ─── Writing Cove ────────────────────────────────────────────────────────────

function Pencil() {
  return (
    <G transform="rotate(-40 50 50)">
      <Rect x={10} y={40} width={12} height={20} rx={4} fill={C.pink} {...st} />
      <Rect x={20} y={40} width={7} height={20} fill={C.stone} {...st} />
      <Rect x={27} y={40} width={47} height={20} fill={C.yellow} {...st} />
      <Path d="M27 47 H74 M27 53 H74" stroke="#E5A92A" strokeWidth={2} />
      <Path d="M74 40 L94 50 L74 60 Z" fill="#F5D6A8" {...st} />
      <Path d="M87 46.5 L94 50 L87 53.5 Z" fill={INK} />
    </G>
  );
}

function Scroll() {
  return (
    <G>
      <Rect x={22} y={18} width={56} height={64} fill={C.cream} {...st} />
      <Path d="M30 32 H70 M30 42 H66 M30 52 H70 M30 62 H58" stroke={C.khaki} strokeWidth={3} strokeLinecap="round" />
      <Rect x={14} y={10} width={72} height={14} rx={7} fill={C.khaki} {...st} />
      <Rect x={14} y={76} width={72} height={14} rx={7} fill={C.khaki} {...st} />
      <Circle cx={14} cy={17} r={4} fill={C.woodDark} {...thin} />
      <Circle cx={86} cy={17} r={4} fill={C.woodDark} {...thin} />
      <Circle cx={14} cy={83} r={4} fill={C.woodDark} {...thin} />
      <Circle cx={86} cy={83} r={4} fill={C.woodDark} {...thin} />
      <Path d="M60 76 L64 96 L68 90 L72 96 L70 76 Z" fill={C.red} {...thin} />
    </G>
  );
}

function Snail() {
  return (
    <G>
      <Path d="M28 48 L22 32 M34 48 L36 32" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={22} cy={31} r={3.4} fill={INK} />
      <Circle cx={36} cy={31} r={3.4} fill={INK} />
      <Path d="M12 84 C8 70 14 48 26 46 C36 46 38 58 38 74 H86 C92 74 92 86 84 86 H18 Q12 86 12 84 Z" fill="#B9D98C" {...st} />
      <Circle cx={60} cy={50} r={25} fill={C.orange} {...st} />
      <Path d="M60 52 A4 4 0 1 1 64 48 A9 9 0 1 1 52 56 A15 15 0 1 1 76 44" stroke="#B85A1E" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Shine d="M44 40 Q48 30 58 27" />
      <Path d="M22 62 Q26 65 30 62" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Hedgehog() {
  const spikes: string[] = [];
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1.05 + (i / n) * 1.05);
    const r = i % 2 === 0 ? 1 : 1.25;
    spikes.push(`${(58 + Math.cos(a) * 34 * r).toFixed(1)},${(66 + Math.sin(a) * 30 * r).toFixed(1)}`);
  }
  return (
    <G>
      <Polygon points={`${spikes.join(' ')} 92,78 40,82`} fill="#7A4E2C" {...st} />
      <Ellipse cx={58} cy={68} rx={32} ry={20} fill="#9B6A3C" />
      <Circle cx={60} cy={34} r={8} fill={C.red} {...st} />
      <Path d="M60 26 Q62 20 66 19" stroke={C.green} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M8 70 C12 58 24 50 38 54 L44 82 H26 C14 82 6 76 8 70 Z" fill="#EFD3AE" {...st} />
      <Circle cx={8} cy={70} r={3.6} fill={INK} />
      <Eye x={26} y={63} r={3} />
      <Circle cx={30} cy={72} r={3} fill={C.pink} opacity={0.7} />
      <Path d="M30 82 v6 M60 82 v6 M78 80 v6" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </G>
  );
}

function Books() {
  const book = (x: number, y: number, w: number, fill: string, band: string) => (
    <G>
      <Rect x={x} y={y} width={w} height={17} rx={3} fill={fill} {...st} />
      <Rect x={x + w - 9} y={y + 3} width={6} height={11} fill={C.cream} {...thin} />
      <Path d={`M${x + 8} ${y + 2} V${y + 15}`} stroke={band} strokeWidth={3} />
    </G>
  );
  return (
    <G>
      {book(12, 70, 74, C.red, C.gold)}
      {book(18, 52, 66, C.teal, C.white)}
      <G transform="rotate(-6 46 40)">{book(14, 32, 64, C.yellow, C.orange)}</G>
      <Path d="M62 30 L62 14 L68 20 L74 14 L74 30" fill={C.purple} {...thin} />
    </G>
  );
}

function MagicWand() {
  return (
    <G>
      <Tube d="M18 86 L58 44" c="#3B2A5A" w={6} />
      <Path d="M16 88 L24 80" stroke={C.white} strokeWidth={6} strokeLinecap="round" />
      <Polygon points={starPoints(66, 34, 22, 10)} fill={C.gold} {...st} />
      <Polygon points={starPoints(66, 34, 11, 5)} fill={C.goldLight} />
      <Sparkle x={30} y={30} s={6} c={C.pinkLight} />
      <Sparkle x={88} y={64} s={5} c={C.tealLight} />
      <Sparkle x={46} y={14} s={4} c={C.goldLight} />
    </G>
  );
}

// ─── Prizes and growth ───────────────────────────────────────────────────────

function PalmTree() {
  const leaf = (deg: number, c: string) => (
    <Path d="M0 0 Q20 -16 42 2 Q22 -4 0 0 Z" fill={c} {...st} transform={`translate(54 30) rotate(${deg})`} />
  );
  return (
    <G>
      <Path d="M42 94 Q40 62 52 32 L60 34 Q50 62 54 94 Z" fill={C.wood} {...st} />
      <Path d="M44 80 H54 M45 66 H55 M48 52 H57" stroke={C.woodDark} strokeWidth={2} />
      {leaf(200, C.greenDark)}
      {leaf(-30, C.greenDark)}
      {leaf(160, C.green)}
      {leaf(20, C.green)}
      {leaf(-95, C.green)}
      <Circle cx={50} cy={36} r={5} fill="#7A4E28" {...thin} />
      <Circle cx={59} cy={37} r={5} fill="#7A4E28" {...thin} />
    </G>
  );
}

function Balloon() {
  return (
    <G>
      <Path d="M50 70 Q44 78 52 84 Q58 90 50 98" stroke={INK} strokeWidth={2} fill="none" />
      <Path d="M46 72 L54 72 L50 66 Z" fill={C.red} {...thin} />
      <Ellipse cx={50} cy={38} rx={26} ry={30} fill={C.red} {...st} />
      <Path d="M34 26 Q38 16 48 14" stroke={C.white} strokeWidth={5} opacity={0.6} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Hut() {
  return (
    <G>
      <Rect x={24} y={54} width={52} height={38} fill={C.wood} {...st} />
      <Path d="M30 54 V92 M40 54 V92 M60 54 V92 M70 54 V92" stroke={C.woodDark} strokeWidth={1.6} />
      <Path d="M43 92 V72 Q50 64 57 72 V92 Z" fill="#5A3A1E" {...thin} />
      <Path d="M8 62 L50 16 L92 62 Z" fill={C.khaki} {...st} />
      <Path d="M22 56 L36 40 M34 60 L50 28 M66 60 L50 28 M78 56 L64 40 M50 62 V40" stroke="#B89662" strokeWidth={2} />
      <Path d="M8 62 L50 16 L92 62" fill="none" {...st} />
    </G>
  );
}

function Whale() {
  return (
    <G>
      <Path d="M30 26 Q28 14 20 12 M30 26 Q32 14 40 12 M30 26 V12" stroke={C.glass} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M80 56 L92 34 L84 40 L78 30 L74 54 Z" fill="#3F78C2" {...st} />
      <Path d="M8 60 C8 38 28 28 50 30 C72 32 84 44 84 58 C84 74 68 82 48 82 C26 82 8 76 8 60 Z" fill="#4F8DDB" {...st} />
      <Path d="M14 66 C30 76 54 78 76 68 C70 78 58 82 46 82 C30 82 18 76 14 66 Z" fill="#CFE5FF" />
      <Path d="M28 72 V78 M38 74 V80 M48 74 V81 M58 73 V79" stroke="#9BBDE6" strokeWidth={1.6} />
      <Path d="M8 60 C8 38 28 28 50 30 C72 32 84 44 84 58 C84 74 68 82 48 82 C26 82 8 76 8 60 Z" fill="none" {...st} />
      <Eye x={24} y={52} r={3.2} />
      <Path d="M12 62 Q22 68 32 64" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d="M46 62 L38 72 L54 68 Z" fill="#3F78C2" {...thin} />
    </G>
  );
}

function PirateFlag() {
  return (
    <G>
      <Line x1={16} y1={10} x2={16} y2={94} {...st} strokeWidth={5} />
      <Line x1={16} y1={10} x2={16} y2={94} stroke={C.woodDark} strokeWidth={2.5} />
      <Circle cx={16} cy={9} r={4} fill={C.gold} {...thin} />
      <Path d="M18 16 Q42 8 60 16 Q76 22 90 16 V60 Q76 66 60 60 Q42 52 18 60 Z" fill="#2E2A3A" {...st} />
      <Path d="M40 48 L66 30 M40 30 L66 48" stroke={C.white} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={53} cy={34} r={9} fill={C.white} />
      <Rect x={48} y={38} width={10} height={7} rx={2} fill={C.white} />
      <Circle cx={50} cy={34} r={2.4} fill="#2E2A3A" />
      <Circle cx={56} cy={34} r={2.4} fill="#2E2A3A" />
    </G>
  );
}

function Sprout() {
  return (
    <G>
      <Ellipse cx={50} cy={84} rx={30} ry={10} fill="#9B6A3C" {...st} />
      <Tube d="M50 80 V46" c={C.green} w={5} />
      <Path d="M50 52 Q30 50 22 32 Q42 28 50 46 Z" fill={C.green} {...st} />
      <Path d="M50 46 Q66 28 82 30 Q78 50 50 50 Z" fill={C.greenLight} {...st} />
      <Path d="M30 36 Q40 40 46 46 M74 34 Q64 40 56 46" stroke={C.greenDark} strokeWidth={1.6} fill="none" />
    </G>
  );
}

function StickerBook() {
  return (
    <G>
      <Rect x={20} y={12} width={64} height={78} rx={6} fill={C.cream} {...st} />
      <Rect x={14} y={10} width={64} height={78} rx={6} fill={C.teal} {...st} />
      <Rect x={14} y={10} width={12} height={78} rx={5} fill="#2F8A86" {...st} />
      <Path d="M20 22 V40" stroke={C.tealLight} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Circle cx={52} cy={40} r={17} fill={C.white} {...thin} />
      <Polygon points={starPoints(52, 41, 13, 6)} fill={C.yellow} {...thin} />
      <Rect x={34} y={64} width={34} height={14} rx={7} fill={C.white} {...thin} />
      <Circle cx={42} cy={71} r={4} fill={C.red} />
      <Circle cx={52} cy={71} r={4} fill={C.orange} />
      <Circle cx={62} cy={71} r={4} fill={C.green} />
    </G>
  );
}

function Crayon() {
  return (
    <G transform="rotate(-42 50 50)">
      <Rect x={12} y={38} width={60} height={24} rx={5} fill={C.purple} {...st} />
      <Rect x={26} y={38} width={34} height={24} fill={C.purpleLight} {...st} />
      <Path d="M32 44 Q38 50 32 56 M44 44 Q50 50 44 56" stroke={C.purple} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M72 40 L92 50 L72 60 Z" fill={C.purple} {...st} />
      <Path d="M16 42 V58" stroke={C.white} strokeWidth={3} opacity={0.5} strokeLinecap="round" />
    </G>
  );
}

// ─── Everyday icons: tickets, backpack, camp ─────────────────────────────────

function Ticket() {
  return (
    <G transform="rotate(-14 50 50)">
      <Path
        d="M14 28 H86 Q90 28 90 32 V43 A7 7 0 0 0 90 57 V68 Q90 72 86 72 H14 Q10 72 10 68 V57 A7 7 0 0 0 10 43 V32 Q10 28 14 28 Z"
        fill="#FFC23D"
        {...st}
      />
      <Path d="M32 31 V69" stroke={INK} strokeWidth={2.2} strokeDasharray="3 4" />
      <Polygon points={starPoints(61, 51, 14, 6.5)} fill={C.red} {...thin} />
      <Path d="M16 34 H84" stroke={C.white} strokeWidth={3} opacity={0.55} strokeLinecap="round" />
    </G>
  );
}

function Backpack() {
  return (
    <G>
      <Path d="M34 26 Q34 10 50 10 Q66 10 66 26" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M34 26 Q34 10 50 10 Q66 10 66 26" stroke={C.woodDark} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Rect x={20} y={22} width={60} height={70} rx={18} fill={C.orange} {...st} />
      <Path d="M20 46 Q50 56 80 46 V40 Q80 22 62 22 H38 Q20 22 20 40 Z" fill="#D9702A" {...st} />
      <Rect x={44} y={44} width={12} height={10} rx={3} fill={C.gold} {...thin} />
      <Rect x={30} y={62} width={40} height={22} rx={8} fill={C.orangeLight} {...thin} />
      <Path d="M30 70 H70" stroke={INK} strokeWidth={1.6} />
      <Path d="M26 30 Q24 38 25 44" stroke={C.white} strokeWidth={3.5} opacity={0.5} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Tent() {
  return (
    <G>
      <Line x1={50} y1={20} x2={50} y2={6} {...thin} />
      <Path d="M50 6 L64 10 L50 14 Z" fill={C.red} {...thin} />
      <Path d="M8 88 L50 18 L92 88 Z" fill={C.teal} {...st} />
      <Path d="M50 18 L92 88 H70 Z" fill="#2F8A86" />
      <Path d="M8 88 L50 18 L92 88 Z" fill="none" {...st} />
      <Path d="M50 40 L36 88 H64 Z" fill="#5A3A1E" {...thin} />
      <Path d="M50 40 L36 88 H44 Q46 62 50 40 Z" fill={C.orange} {...thin} />
      <Path d="M4 90 H96" {...st} />
    </G>
  );
}

function Lock() {
  return (
    <G>
      <Path d="M32 44 V32 Q32 14 50 14 Q68 14 68 32 V44" stroke={INK} strokeWidth={13} fill="none" />
      <Path d="M32 44 V32 Q32 14 50 14 Q68 14 68 32 V44" stroke={C.stone} strokeWidth={7} fill="none" />
      <Rect x={20} y={42} width={60} height={46} rx={10} fill={C.gold} {...st} />
      <Circle cx={50} cy={60} r={6} fill={INK} />
      <Path d="M47 62 L45 76 H55 L53 62 Z" fill={INK} />
      <Path d="M26 50 V66" stroke={C.goldLight} strokeWidth={3.5} strokeLinecap="round" />
    </G>
  );
}

function Flag() {
  return (
    <G>
      <Line x1={26} y1={12} x2={26} y2={92} {...st} strokeWidth={6} />
      <Line x1={26} y1={12} x2={26} y2={92} stroke={C.woodDark} strokeWidth={3} />
      <Path d="M28 14 Q50 8 60 18 Q72 28 88 22 L80 38 L90 52 Q72 58 60 48 Q48 40 28 50 Z" fill={C.red} {...st} />
      <Path d="M32 20 Q48 15 56 22" stroke={C.redLight} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Circle cx={26} cy={11} r={4} fill={C.gold} {...thin} />
    </G>
  );
}

function Hammer() {
  return (
    <G transform="rotate(-35 50 50)">
      <Rect x={44} y={34} width={12} height={58} rx={5} fill={C.wood} {...st} />
      <Path d="M47 42 V84" stroke={C.orangeLight} strokeWidth={2.5} opacity={0.7} strokeLinecap="round" />
      <Path d="M22 16 H70 Q80 16 82 24 L84 34 H70 V38 H22 Q18 38 18 34 V20 Q18 16 22 16 Z" fill="#7C8796" {...st} />
      <Path d="M24 21 H66" stroke={C.white} strokeWidth={3} opacity={0.5} strokeLinecap="round" />
    </G>
  );
}

// ─── Dinosaur Valley ─────────────────────────────────────────────────────────

function Bone() {
  return (
    <G transform="rotate(-35 50 50)">
      <Path d="M24 50 H76" stroke={INK} strokeWidth={19} strokeLinecap="round" />
      <Path d="M24 50 H76" stroke="#F4EAD3" strokeWidth={13} strokeLinecap="round" />
      {[
        [18, 40],
        [18, 60],
        [82, 40],
        [82, 60],
      ].map(([x, y]) => (
        <Circle key={`${x}${y}`} cx={x} cy={y} r={11} fill="#F4EAD3" {...st} />
      ))}
      <Path d="M24 50 H76" stroke="#F4EAD3" strokeWidth={13} strokeLinecap="round" />
      <Path d="M30 46 H66" stroke={C.white} strokeWidth={3.5} strokeLinecap="round" opacity={0.8} />
    </G>
  );
}

function DinoEgg() {
  return (
    <G>
      <Ellipse cx={50} cy={86} rx={34} ry={8} fill="#C9A26A" {...st} />
      <Path d="M50 10 C30 10 20 40 20 58 C20 76 34 88 50 88 C66 88 80 76 80 58 C80 40 70 10 50 10 Z" fill="#DDEFD2" {...st} />
      <Circle cx={38} cy={44} r={5} fill="#8FC98A" />
      <Circle cx={60} cy={34} r={4} fill="#8FC98A" />
      <Circle cx={62} cy={62} r={6} fill="#8FC98A" />
      <Circle cx={40} cy={70} r={3.5} fill="#8FC98A" />
      <Path d="M24 52 L34 46 L40 54 L48 46 L56 54 L64 46 L72 54 L77 50" stroke={INK} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
      <Shine d="M32 30 Q36 20 44 16" />
    </G>
  );
}

function Volcano() {
  return (
    <G>
      <Circle cx={56} cy={14} r={8} fill="#B8B2AA" {...thin} />
      <Circle cx={66} cy={8} r={6} fill="#CFCAC3" {...thin} />
      <Path d="M8 88 L36 28 H64 L92 88 Z" fill="#A0705A" {...st} />
      <Path d="M36 28 H64 L58 46 L52 38 L46 52 L40 40 Z" fill={C.orange} {...thin} />
      <Path d="M50 28 L52 38" stroke={C.yellow} strokeWidth={3} strokeLinecap="round" />
      <Path d="M4 90 H96" {...st} />
      <Path d="M18 80 Q26 70 34 74" stroke="#C48D72" strokeWidth={3} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Amber() {
  return (
    <G>
      <Path d="M50 8 C72 14 88 34 86 56 C84 78 66 92 46 90 C26 88 12 72 14 50 C16 28 30 6 50 8 Z" fill="#F4A62A" {...st} />
      <Path d="M50 14 C68 20 80 36 78 54 C76 72 62 84 46 82" stroke="#FFC861" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.7} />
      <G opacity={0.85}>
        <Ellipse cx={50} cy={54} rx={8} ry={5} fill="#7A4E28" />
        <Circle cx={41} cy={53} r={3.4} fill="#7A4E28" />
        <Ellipse cx={52} cy={46} rx={8} ry={4} fill="#FFF1D6" opacity={0.7} transform="rotate(-25 52 46)" />
        <Path d="M46 58 l-4 6 M52 59 l0 7 M57 58 l4 6" stroke="#7A4E28" strokeWidth={1.6} strokeLinecap="round" />
      </G>
      <Path d="M26 34 Q32 20 44 16" stroke={C.white} strokeWidth={4} opacity={0.7} fill="none" strokeLinecap="round" />
      <Sparkle x={80} y={18} s={6} c={C.goldLight} />
    </G>
  );
}

const TRexSticker: Draw = () => <DinoBody dino="trex" />;
const LongNeckSticker: Draw = () => <DinoBody dino="brachiosaurus" />;

// ─── The lookup ──────────────────────────────────────────────────────────────

const city = (id: string): Draw => CITY_PARTS[id];

/** Our drawing for each emoji the data uses. Variation selectors are ignored. */
const RAW: Record<string, Draw> = {
  '🌈': Rainbow,
  '🦋': Butterfly,
  '🌷': Tulip,
  '🦜': Parrot,
  '🎨': Palette,
  '🦄': Unicorn,
  '⛰': Mountain,
  '🔺': Triangle,
  '🟦': SquareBlock,
  '⭐': Star,
  '🐐': Goat,
  '💎': Diamond,
  '🧩': PuzzlePiece,
  '🐢': SeaTurtle,
  '🐠': TropicalFish,
  '🖼': PictureFrame,
  '🐙': Octopus,
  '🌟': GlowingStar,
  '🚀': Rocket,
  '🧑‍🚀': Astronaut,
  '🪐': RingedPlanet,
  '🌙': CrescentMoon,
  '☄': Comet,
  '🌌': MilkyWay,
  '🛰': Satellite,
  '🌉': Bridge,
  '🧮': Abacus,
  '🎲': Dice,
  '🐞': Ladybug,
  '🔢': NumberBlocks,
  '🏆': Trophy,
  '🪨': SteppingStones,
  '🐸': Frog,
  '🦓': Zebra,
  '🐍': Snake,
  '🐉': Dragon,
  '🌲': city('pine'),
  '🌳': city('tree'),
  '🏰': city('castle'),
  '🦊': Fox,
  '🍄': Mushroom,
  '🦉': Owl,
  '🗝': GoldenKey,
  '👑': Crown,
  '🐚': Seashell,
  '🦀': Crab,
  '⛵': Sailboat,
  '🐬': Dolphin,
  '🏖': Beach,
  '🔭': Telescope,
  '🧭': Compass,
  '🗺': TreasureMap,
  '🦅': Eagle,
  '✏': Pencil,
  '📜': Scroll,
  '🐌': Snail,
  '🦔': Hedgehog,
  '📚': Books,
  '🪄': MagicWand,
  '🌴': PalmTree,
  '🎈': Balloon,
  '🛖': Hut,
  '🐳': Whale,
  '🏴‍☠️': PirateFlag,
  '🌱': Sprout,
  '📒': StickerBook,
  '🖍': Crayon,
  '🎟': Ticket,
  '🎒': Backpack,
  '⛺': Tent,
  '🔒': Lock,
  '🚩': Flag,
  '🔨': Hammer,
  '🦴': Bone,
  '🥚': DinoEgg,
  '🌋': Volcano,
  '🟠': Amber,
  '🦖': TRexSticker,
  '🦕': LongNeckSticker,
};

const clean = (emoji: string) => emoji.replace(/\uFE0F/g, '');
const ART: Record<string, Draw> = Object.fromEntries(Object.entries(RAW).map(([k, v]) => [clean(k), v]));

export const hasStickerArt = (emoji: string | undefined) => !!emoji && clean(emoji) in ART;

/** Our own drawing of `emoji` at size×size points, or null if there is none yet */
export function StickerArt({ emoji, size }: { emoji: string; size: number }) {
  const Draw = ART[clean(emoji)];
  if (!Draw) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Draw />
    </Svg>
  );
}

/**
 * Our drawing when there is one, else the emoji itself. `size` is the box
 * both take up, so swapping one for the other never moves the layout.
 */
export function Art({ emoji, size }: { emoji: string; size: number }) {
  if (hasStickerArt(emoji)) return <StickerArt emoji={emoji} size={size} />;
  return (
    <RNText style={{ fontSize: size * 0.78, lineHeight: size, width: size, height: size, textAlign: 'center' }} allowFontScaling={false}>
      {emoji}
    </RNText>
  );
}

/** Every emoji we have a drawing for (for the art preview) */
export const STICKER_ART_KEYS = Object.keys(RAW);
