import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** Kaiten's rocket, pointing up: the same red and white as the one he built at camp */
export function RocketArt({ size, flame = false }: { size: number; flame?: boolean }) {
  return (
    <Svg width={size * 0.6} height={size} viewBox="0 0 60 100">
      {flame && (
        <>
          <Path d="M20 78 Q30 104 40 78 Z" fill="#F97316" />
          <Path d="M24 78 Q30 94 36 78 Z" fill="#FDE047" />
        </>
      )}
      <Path d="M18 58 L4 80 L18 76 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth={2} />
      <Path d="M42 58 L56 80 L42 76 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth={2} />
      <Path d="M18 80 V34 Q18 20 30 12 Q42 20 42 34 V80 Z" fill="#F8FAFC" stroke="#475569" strokeWidth={2.5} />
      <Path d="M19 30 Q30 -2 41 30 Q30 25 19 30 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth={2} />
      <Circle cx={30} cy={46} r={8} fill="#7DD3FC" stroke="#475569" strokeWidth={3} />
      <Circle cx={27.5} cy={43.5} r={2.5} fill="#FFFFFF" />
      <Path d="M18 68 H42" stroke="#EF4444" strokeWidth={5} />
    </Svg>
  );
}
