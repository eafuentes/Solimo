import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { BodyId } from '@/lib/space';

/**
 * The Sun, the planets and our Moon, drawn simply but true to life (Mars is
 * rusty red with a white ice cap, Jupiter has its bands and the Great Red
 * Spot, Saturn its rings, Uranus a ring standing on end), so what a child
 * learns to recognize here is what the real thing looks like.
 *
 * `size` is the planet's width; Saturn and the Sun's rays reach a little
 * outside it (the box is wider than the ball).
 */
export function PlanetArt({ body, size }: { body: BodyId; size: number }) {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, '');
  const shade = `shade${id}`;
  const clip = `clip${id}`;
  // The ball: r 34 in a 100 box (room for rings and rays)
  const R = 34;
  const ball = (fill: string) => <Circle cx={50} cy={50} r={R} fill={fill} />;
  /** Light from the upper left, shadow lower right: makes every ball round */
  const light = <Circle cx={50} cy={50} r={R} fill={`url(#${shade})`} />;

  return (
    <Svg width={size * 1.47} height={size * 1.47} viewBox="0 0 100 100" style={{ margin: -size * 0.235 }}>
      <Defs>
        <RadialGradient id={shade} cx="36%" cy="32%" r="75%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.35} />
          <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.38} />
        </RadialGradient>
        <ClipPath id={clip}>
          <Circle cx={50} cy={50} r={R} />
        </ClipPath>
        <ClipPath id={`${clip}s`}>
          <Circle cx={50} cy={50} r={28} />
        </ClipPath>
      </Defs>
      {art(body, ball, light, clip, shade)}
    </Svg>
  );
}

function art(body: BodyId, ball: (f: string) => React.ReactElement, light: React.ReactElement, clip: string, shade: string) {
  const inside = (children: React.ReactNode) => <G clipPath={`url(#${clip})`}>{children}</G>;
  switch (body) {
    case 'sun': {
      const rays = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const p = (r: number, da = 0) => `${50 + Math.cos(a + da) * r},${50 + Math.sin(a + da) * r}`;
        return <Polygon key={i} points={`${p(37, -0.14)} ${p(48)} ${p(37, 0.14)}`} fill="#FDBA25" />;
      });
      return (
        <G>
          {rays}
          {ball('#FFC928')}
          <Circle cx={50} cy={50} r={27} fill="#FFDD55" />
          <Circle cx={43} cy={42} r={11} fill="#FFEA8C" opacity={0.7} />
        </G>
      );
    }
    case 'mercury':
      return (
        <G>
          {ball('#A8A29E')}
          {inside(
            <G fill="#78716C">
              <Circle cx={38} cy={40} r={6} />
              <Circle cx={60} cy={34} r={4} />
              <Circle cx={62} cy={58} r={8} />
              <Circle cx={40} cy={64} r={4.5} />
              <Circle cx={74} cy={46} r={3} />
            </G>
          )}
          {light}
        </G>
      );
    case 'venus':
      return (
        <G>
          {ball('#E9C77B')}
          {inside(
            <G fill="none" stroke="#F8E3B0" strokeWidth={5} strokeLinecap="round" opacity={0.85}>
              <Path d="M14 40 Q34 30 54 40 T 90 38" />
              <Path d="M12 56 Q36 48 56 58 T 92 54" />
              <Path d="M20 70 Q40 64 60 72 T 86 70" />
            </G>
          )}
          {light}
        </G>
      );
    case 'earth':
      return (
        <G>
          {ball('#2F7FE0')}
          {inside(
            <G>
              <Path d="M24 30 Q34 22 44 28 Q48 36 40 42 Q42 52 34 58 Q26 54 26 46 Q20 40 24 30 Z" fill="#3FAE5A" />
              <Path d="M56 24 Q68 22 76 30 Q72 38 64 36 Q58 32 56 24 Z" fill="#3FAE5A" />
              <Path d="M54 48 Q64 44 72 50 Q76 62 68 72 Q60 76 58 66 Q52 58 54 48 Z" fill="#3FAE5A" />
              <Ellipse cx={50} cy={84} rx={26} ry={6} fill="#F1F5F9" />
              <Path d="M30 66 Q40 62 48 66" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
              <Path d="M60 40 Q70 38 80 42" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
            </G>
          )}
          {light}
        </G>
      );
    case 'moon':
      return (
        <G>
          {ball('#D6D3D1')}
          {inside(
            <G fill="#A8A29E">
              <Circle cx={40} cy={38} r={7} />
              <Circle cx={62} cy={44} r={5} />
              <Circle cx={48} cy={62} r={9} />
              <Circle cx={68} cy={64} r={3.5} />
              <Circle cx={30} cy={56} r={3} />
            </G>
          )}
          {light}
        </G>
      );
    case 'mars':
      return (
        <G>
          {ball('#D2552E')}
          {inside(
            <G>
              <Path d="M20 48 Q34 42 46 50 Q58 58 74 52 Q80 60 70 66 Q52 70 40 62 Q28 58 20 48 Z" fill="#9F3A1D" opacity={0.7} />
              <Circle cx={36} cy={34} r={5} fill="#9F3A1D" opacity={0.55} />
              <Ellipse cx={50} cy={17} rx={16} ry={5} fill="#FFFFFF" />
            </G>
          )}
          {light}
        </G>
      );
    case 'jupiter':
      return (
        <G>
          {ball('#E8CFA6')}
          {inside(
            <G>
              <Rect x={0} y={24} width={100} height={7} fill="#B9825A" />
              <Rect x={0} y={36} width={100} height={5} fill="#F6E7CC" />
              <Rect x={0} y={44} width={100} height={8} fill="#C08A5E" />
              <Rect x={0} y={58} width={100} height={6} fill="#B9825A" />
              <Rect x={0} y={70} width={100} height={5} fill="#D9B48A" />
              <Ellipse cx={62} cy={61} rx={8} ry={5} fill="#C2452D" />
            </G>
          )}
          {light}
        </G>
      );
    case 'saturn': {
      const ring = (front: boolean) => (
        <Path
          d={front ? 'M4 54 Q50 76 96 54' : 'M4 54 Q50 32 96 54'}
          stroke="#D9C08A"
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
          opacity={front ? 1 : 0.9}
        />
      );
      return (
        <G>
          {ring(false)}
          <G>
            <Circle cx={50} cy={50} r={28} fill="#E9D29A" />
            <G clipPath={`url(#${clip}s)`}>
              <Rect x={0} y={36} width={100} height={5} fill="#D4B271" />
              <Rect x={0} y={60} width={100} height={4} fill="#D4B271" />
            </G>
            <Circle cx={50} cy={50} r={28} fill={`url(#${shade})`} />
          </G>
          {ring(true)}
        </G>
      );
    }
    case 'uranus':
      return (
        <G>
          <Ellipse cx={50} cy={50} rx={9} ry={46} stroke="#B6E3EA" strokeWidth={2.5} fill="none" opacity={0.8} />
          {ball('#8FD8E3')}
          {light}
          <Path d="M50 4 Q56 50 50 96" stroke="#E0F7FA" strokeWidth={2.5} fill="none" opacity={0.9} />
        </G>
      );
    case 'neptune':
      return (
        <G>
          {ball('#3559D6')}
          {inside(
            <G>
              <Ellipse cx={40} cy={46} rx={7} ry={4} fill="#1E3A9A" />
              <Path d="M30 62 Q50 58 72 64" stroke="#8FA8FF" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
              <Path d="M24 34 Q44 30 60 34" stroke="#6E8CF5" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.8} />
            </G>
          )}
          {light}
        </G>
      );
  }
}
