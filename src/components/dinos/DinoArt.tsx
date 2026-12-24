import React, { createContext, useContext } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C, INK, st, thin } from '@/components/art/style';
import type { DinoId } from '@/lib/dinos';

/**
 * The dinosaurs of Dinosaur Valley, drawn in Solimo's storybook style. Each
 * stands on the ground at the bottom of a 100×100 box, facing left.
 *
 * Shapes follow the real animals (T. rex's big head and tiny two-fingered
 * arms, Brachiosaurus's front legs longer than its back legs, feathers on
 * Velociraptor), so what a child learns to recognize is the real thing.
 * Colors are a guess, as they are for scientists too.
 *
 * `fossil` draws the same animal as old bones in pale stone: what the child
 * digs up before it comes to life.
 */

interface Palette {
  main: string;
  dark: string;
  light: string;
  accent: string;
}

const BONE: Palette = { main: '#EFE3C8', dark: '#D9C8A2', light: '#F8F1DF', accent: '#E3D3AD' };

const PALETTES: Record<DinoId, Palette> = {
  trex: { main: '#6BAF5B', dark: '#4E8C44', light: '#CDE7A0', accent: '#3F7337' },
  triceratops: { main: '#E98A3F', dark: '#C96E2A', light: '#FFD1A1', accent: '#FFF1D6' },
  stegosaurus: { main: '#5FA8A0', dark: '#43867F', light: '#BFE5DE', accent: '#F0784F' },
  brachiosaurus: { main: '#8EA6DE', dark: '#6C86C4', light: '#D5E0F7', accent: '#5C73AF' },
  velociraptor: { main: '#C9925A', dark: '#A8733F', light: '#F1D6B0', accent: '#3F8FD8' },
  ankylosaurus: { main: '#B79A62', dark: '#8F7646', light: '#E5D3A8', accent: '#F4E9CF' },
  pteranodon: { main: '#9AA9C2', dark: '#74839E', light: '#DCE3EE', accent: '#E8643C' },
  parasaurolophus: { main: '#E9C24A', dark: '#C9A132', light: '#FFF0B8', accent: '#D9573D' },
};

const FossilCtx = createContext(false);

function Eye({ x, y, r = 2.8 }: { x: number; y: number; r?: number }) {
  const fossil = useContext(FossilCtx);
  if (fossil) return <Circle cx={x} cy={y} r={r * 1.2} fill="#8A7650" />;
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={INK} />
      <Circle cx={x - r * 0.35} cy={y - r * 0.38} r={r * 0.38} fill={C.white} />
    </G>
  );
}

/** Only on the living animal: stripes, spots, teeth */
function Living({ children }: { children: React.ReactNode }) {
  return useContext(FossilCtx) ? null : <G>{children}</G>;
}

function Leg({ x, y, w = 10, h = 22, fill }: { x: number; y: number; w?: number; h?: number; fill: string }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={w * 0.4} fill={fill} {...st} />
      <Path d={`M${x + 2} ${y + h - 1} h${w - 4}`} stroke={INK} strokeWidth={1.4} />
    </G>
  );
}

function TRex({ p }: { p: Palette }) {
  return (
    <G>
      {/* Far leg */}
      <Path d="M56 60 L52 80 L44 91 H58 L62 80 L66 62 Z" fill={p.dark} {...st} />
      {/* Body, neck and tail in one */}
      <Path
        d="M34 32 C44 28 56 30 66 36 C76 41 88 38 99 28 C94 44 82 54 70 60 C62 66 50 67 43 61 C38 56 36 50 32 44 Z"
        fill={p.main}
        {...st}
      />
      <Path d="M40 60 C48 65 58 64 66 60" stroke={p.light} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Living>
        <Path d="M54 33 l-3 6 M62 35 l-3 6 M70 38 l-3 6 M78 40 l-2 5" stroke={p.dark} strokeWidth={3} strokeLinecap="round" />
      </Living>
      {/* Tiny arms, two fingers */}
      <Path d="M44 52 L37 57 M37 57 l-2 -2 M37 57 l-1 2" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d="M44 52 L37 57" stroke={p.main} strokeWidth={2.5} strokeLinecap="round" />
      {/* Head */}
      <Path d="M6 30 C6 20 16 14 28 15 C38 16 45 22 43 31 C41 40 33 44 22 44 L10 44 C6 42 4 36 6 30 Z" fill={p.main} {...st} />
      <Path d="M8 37 Q22 40 38 35" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Living>
        <Path d="M12 37.5 l2 3 l2 -2.6 M19 38.6 l2 3 l2 -3 M26 38.4 l2 3 l2 -3.2" fill={C.white} stroke={INK} strokeWidth={1} />
      </Living>
      <Circle cx={10} cy={25} r={1.4} fill={INK} />
      <Path d="M24 19 L33 20" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <Eye x={29} y={24} />
      {/* Near leg */}
      <Path d="M57 62 L57 82 L50 91 H67 L69 82 L72 62 Z" fill={p.main} {...st} />
      <Ellipse cx={64} cy={59} rx={11} ry={12} fill={p.main} {...st} />
      <Path d="M54 91 v-3 M59 91 v-3" stroke={INK} strokeWidth={1.6} />
    </G>
  );
}

function Triceratops({ p }: { p: Palette }) {
  return (
    <G>
      <Leg x={70} y={66} fill={p.dark} />
      <Leg x={40} y={66} fill={p.dark} />
      <Path d="M84 52 Q96 56 99 68 Q90 63 82 66 Z" fill={p.main} {...st} />
      <Ellipse cx={62} cy={58} rx={27} ry={18} fill={p.main} {...st} />
      <Path d="M42 66 C56 74 72 74 84 66" stroke={p.light} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Living>
        <Path d="M56 44 l-2 6 M66 42 l-2 6 M76 45 l-2 6" stroke={p.dark} strokeWidth={3} strokeLinecap="round" />
      </Living>
      <Leg x={78} y={68} fill={p.main} />
      <Leg x={48} y={68} fill={p.main} />
      {/* The frill, then the face with three horns */}
      <Path d="M30 50 C22 30 34 14 50 18 C60 22 60 40 52 54 Z" fill={p.light} {...st} />
      <Living>
        <Path d="M34 30 Q44 22 52 30" stroke={p.main} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Circle cx={30} cy={36} r={2} fill={p.main} />
        <Circle cx={40} cy={22} r={2} fill={p.main} />
        <Circle cx={53} cy={24} r={2} fill={p.main} />
      </Living>
      <Path d="M8 54 C8 46 16 40 28 40 C40 40 46 48 44 57 C42 63 32 66 22 64 L12 62 Z" fill={p.main} {...st} />
      <Path d="M8 54 L2 60 L12 62 Z" fill={p.dark} {...thin} />
      <Path d="M27 42 L12 22 L33 40 Z" fill={p.accent} {...thin} />
      <Path d="M37 42 L30 20 L41 41 Z" fill={p.accent} {...thin} />
      <Path d="M13 49 L9 40 L18 47 Z" fill={p.accent} {...thin} />
      <Eye x={28} y={49} />
    </G>
  );
}

function Stegosaurus({ p }: { p: Palette }) {
  const plates: Array<[number, number, number]> = [
    [37, 47, 10],
    [46, 43, 15],
    [56, 41, 18],
    [66, 41, 17],
    [76, 43, 14],
    [84, 47, 10],
  ];
  return (
    <G>
      {plates.map(([x, y, h]) => (
        <Path
          key={x}
          d={`M${x - 7} ${y + 3} Q${x - 6} ${y - h * 0.6} ${x} ${y - h} Q${x + 6} ${y - h * 0.6} ${x + 7} ${y + 3} Z`}
          fill={p.accent}
          {...st}
        />
      ))}
      <Leg x={70} y={66} fill={p.dark} />
      <Leg x={38} y={66} fill={p.dark} />
      {/* Tail with its spikes */}
      <Path d="M94 42 L99 32 L97 44 Z M90 46 L100 42 L93 49 Z" fill={C.cream} {...thin} />
      <Path d="M84 54 Q93 50 97 42 Q96 56 86 64 Z" fill={p.main} {...st} />
      <Ellipse cx={60} cy={57} rx={28} ry={16} fill={p.main} {...st} />
      <Path d="M40 64 C54 71 70 71 84 64" stroke={p.light} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Leg x={78} y={67} fill={p.main} />
      <Leg x={46} y={67} w={9} h={21} fill={p.main} />
      {/* Small head, low to the ground */}
      <Path d="M36 56 Q26 58 20 64" stroke={INK} strokeWidth={12} strokeLinecap="round" fill="none" />
      <Path d="M36 56 Q26 58 20 64" stroke={p.main} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Ellipse cx={15} cy={66} rx={10} ry={6} fill={p.main} {...st} />
      <Eye x={14} y={64} r={2.2} />
      <Living>
        <Circle cx={52} cy={52} r={2.5} fill={p.dark} />
        <Circle cx={64} cy={50} r={2.5} fill={p.dark} />
        <Circle cx={74} cy={54} r={2.2} fill={p.dark} />
      </Living>
    </G>
  );
}

function Brachiosaurus({ p }: { p: Palette }) {
  return (
    <G>
      <Leg x={70} y={70} w={10} h={21} fill={p.dark} />
      <Leg x={44} y={62} w={10} h={29} fill={p.dark} />
      <Path d="M82 62 Q95 66 99 80 Q90 72 80 72 Z" fill={p.main} {...st} />
      <Ellipse cx={64} cy={64} rx={23} ry={14} fill={p.main} {...st} />
      {/* The long neck, up to the treetops */}
      <Path d="M42 64 C38 46 32 30 24 16 L33 13 C40 28 48 42 58 54 Z" fill={p.main} {...st} />
      <Path d="M29 16 C35 30 42 44 50 56" stroke={p.light} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      <Path d="M12 16 C12 10 18 6 26 7 C32 8 36 12 34 17 C32 21 22 22 14 21 Z" fill={p.main} {...st} />
      <Path d="M22 7 Q26 3 30 7" fill={p.main} {...thin} />
      <Eye x={24} y={12} r={2.3} />
      <Path d="M14 18 Q18 19 21 18" stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Living>
        <Circle cx={60} cy={58} r={3} fill={p.accent} opacity={0.6} />
        <Circle cx={72} cy={56} r={2.4} fill={p.accent} opacity={0.6} />
        <Circle cx={68} cy={66} r={2} fill={p.accent} opacity={0.6} />
        <Circle cx={40} cy={44} r={2} fill={p.accent} opacity={0.6} />
      </Living>
      <Leg x={76} y={72} w={10} h={20} fill={p.main} />
      <Leg x={50} y={64} w={10} h={28} fill={p.main} />
    </G>
  );
}

function Velociraptor({ p }: { p: Palette }) {
  const fossil = useContext(FossilCtx);
  return (
    <G>
      {/* Far leg */}
      <Path d="M58 58 L54 76 L48 88" stroke={INK} strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M58 58 L54 76 L48 88" stroke={p.dark} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M46 89 H56" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      {/* Stiff tail, body */}
      <Path d="M66 40 L99 30 L99 38 L70 54 Z" fill={p.main} {...st} />
      <Ellipse cx={56} cy={48} rx={18} ry={12} fill={p.main} {...st} transform="rotate(-14 56 48)" />
      {/* Neck and long snout */}
      <Path d="M44 46 Q38 38 34 30" stroke={INK} strokeWidth={13} strokeLinecap="round" fill="none" />
      <Path d="M44 46 Q38 38 34 30" stroke={p.main} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M8 30 C10 24 20 22 32 23 C38 24 42 28 40 33 C38 37 30 38 22 37 L10 35 Z" fill={p.main} {...st} />
      <Path d="M12 33 Q22 35 34 33" stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Eye x={30} y={27} r={2.4} />
      {/* Feathers: a crest, and wings on the arms */}
      <Path d="M36 22 L40 14 L42 22 L48 16 L46 26 Z" fill={fossil ? p.dark : p.accent} {...thin} />
      <Path d="M46 46 C40 54 40 62 44 66 L47 60 L51 64 L53 57 L56 58 L54 48 Z" fill={fossil ? p.dark : p.accent} {...thin} />
      <Living>
        <Path d="M60 42 l-3 5 M67 40 l-3 5" stroke={p.dark} strokeWidth={2.5} strokeLinecap="round" />
      </Living>
      {/* Near leg, with the big curved toe claw held up */}
      <Ellipse cx={62} cy={56} rx={8} ry={9} fill={p.main} {...st} />
      <Path d="M62 60 L60 76 L56 88" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M62 60 L60 76 L56 88" stroke={p.main} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M52 90 H64" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
      <Path d="M60 86 Q66 80 64 76" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    </G>
  );
}

function Ankylosaurus({ p }: { p: Palette }) {
  const spikes = [18, 30, 44, 58, 72, 84];
  return (
    <G>
      {/* Tail club */}
      <Path d="M86 62 Q93 60 95 54" stroke={INK} strokeWidth={10} strokeLinecap="round" fill="none" />
      <Path d="M86 62 Q93 60 95 54" stroke={p.main} strokeWidth={5.5} strokeLinecap="round" fill="none" />
      <Ellipse cx={95} cy={51} rx={5} ry={6} fill={p.dark} {...st} />
      <Leg x={70} y={70} w={10} h={20} fill={p.dark} />
      <Leg x={30} y={70} w={10} h={20} fill={p.dark} />
      {/* Side spikes along the bottom of the armor */}
      {spikes.map((x) => (
        <Path key={x} d={`M${x - 5} 69 L${x} 78 L${x + 5} 69 Z`} fill={p.accent} {...thin} />
      ))}
      <Path d="M16 70 C18 48 36 38 56 38 C76 38 90 50 90 70 Z" fill={p.main} {...st} />
      <Living>
        {[
          [32, 56],
          [46, 50],
          [60, 48],
          [74, 54],
          [40, 63],
          [54, 61],
          [68, 63],
          [80, 64],
        ].map(([x, y]) => (
          <Circle key={`${x}${y}`} cx={x} cy={y} r={3.6} fill={p.light} stroke={p.dark} strokeWidth={1.4} />
        ))}
      </Living>
      <Leg x={38} y={72} w={10} h={19} fill={p.main} />
      <Leg x={76} y={72} w={10} h={19} fill={p.main} />
      {/* Low, wide head with little horns */}
      <Path d="M4 68 C4 60 10 56 18 57 C24 58 28 62 26 69 C24 73 14 74 8 73 Z" fill={p.main} {...st} />
      <Path d="M20 58 L24 52 L25 60 Z" fill={p.accent} {...thin} />
      <Eye x={16} y={63} r={2.2} />
    </G>
  );
}

function Pteranodon({ p }: { p: Palette }) {
  return (
    <G>
      {/* Wings of skin, stretched from a long finger */}
      <Path d="M48 50 C36 34 18 30 2 36 C16 42 28 52 44 62 Z" fill={p.light} {...st} />
      <Path d="M54 50 C66 34 84 30 98 36 C84 42 72 52 58 62 Z" fill={p.light} {...st} />
      <Path d="M48 50 C36 34 18 30 2 36" stroke={p.dark} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M54 50 C66 34 84 30 98 36" stroke={p.dark} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Ellipse cx={51} cy={58} rx={8} ry={12} fill={p.main} {...st} />
      <Path d="M46 70 L42 78 M56 70 L60 78" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      {/* Head: a long toothless beak, and a crest pointing back */}
      <Path d="M50 44 L66 30 L58 46 Z" fill={p.accent} {...st} />
      <Path d="M44 42 C46 36 56 36 58 44 C58 48 52 50 48 49 L24 50 Z" fill={p.main} {...st} />
      <Eye x={51} y={42} r={2.2} />
    </G>
  );
}

function Parasaurolophus({ p }: { p: Palette }) {
  return (
    <G>
      <Path d="M56 60 L54 80 L48 91 H60 L62 80 L64 62 Z" fill={p.dark} {...st} />
      <Path d="M82 52 Q94 52 99 62 Q90 62 80 64 Z" fill={p.main} {...st} />
      <Ellipse cx={62} cy={54} rx={24} ry={15} fill={p.main} {...st} />
      <Path d="M42 62 C54 68 70 68 82 61" stroke={p.light} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Living>
        <Path d="M56 41 l-2 6 M65 40 l-2 6 M74 42 l-2 6" stroke={p.dark} strokeWidth={3} strokeLinecap="round" />
      </Living>
      {/* Neck, front leg */}
      <Path d="M44 52 Q36 42 30 34" stroke={INK} strokeWidth={15} strokeLinecap="round" fill="none" />
      <Path d="M44 52 Q36 42 30 34" stroke={p.main} strokeWidth={10} strokeLinecap="round" fill="none" />
      <Path d="M44 60 L40 74 L36 76" stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M44 60 L40 74 L36 76" stroke={p.main} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* The long hollow crest: it may have honked like a trumpet */}
      <Path d="M30 26 Q44 14 56 10" stroke={INK} strokeWidth={10} strokeLinecap="round" fill="none" />
      <Path d="M30 26 Q44 14 56 10" stroke={p.accent} strokeWidth={5.5} strokeLinecap="round" fill="none" />
      {/* Duck-billed head */}
      <Path d="M8 38 C8 32 16 28 26 27 C34 26 38 32 36 37 C34 42 26 44 18 44 L10 44 Z" fill={p.main} {...st} />
      <Path d="M8 38 C6 42 8 45 12 45" fill={p.light} {...thin} />
      <Eye x={26} y={33} r={2.4} />
      {/* Near back leg */}
      <Path d="M62 60 L62 82 L56 91 H72 L74 82 L77 60 Z" fill={p.main} {...st} />
      <Ellipse cx={69} cy={57} rx={10} ry={11} fill={p.main} {...st} />
    </G>
  );
}

const DRAW: Record<DinoId, (props: { p: Palette }) => React.JSX.Element> = {
  trex: TRex,
  triceratops: Triceratops,
  stegosaurus: Stegosaurus,
  brachiosaurus: Brachiosaurus,
  velociraptor: Velociraptor,
  ankylosaurus: Ankylosaurus,
  pteranodon: Pteranodon,
  parasaurolophus: Parasaurolophus,
};

/** The drawing alone, for use inside another <Svg> */
export function DinoBody({ dino, fossil = false }: { dino: DinoId; fossil?: boolean }) {
  const Draw = DRAW[dino];
  return (
    <FossilCtx.Provider value={fossil}>
      <Draw p={fossil ? BONE : PALETTES[dino]} />
    </FossilCtx.Provider>
  );
}

/** One dinosaur at size×size points (`flip` faces it right) */
export function DinoArt({ dino, size, fossil, flip }: { dino: DinoId; size: number; fossil?: boolean; flip?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <G transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        <DinoBody dino={dino} fossil={fossil} />
      </G>
    </Svg>
  );
}
