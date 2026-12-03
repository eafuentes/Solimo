import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface StrokeBuddyProps {
  size?: number;
}

/** Small Buddy face used as the writing stroke guide dot */
export function StrokeBuddy({ size = 28 }: StrokeBuddyProps) {
  const r = size / 2;
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={r} cy={r} r={r - 1} fill="#7DD3FC" />
        <Circle cx={r * 0.72} cy={r * 0.85} r={r * 0.12} fill="#1a1a1a" />
        <Circle cx={r * 1.28} cy={r * 0.85} r={r * 0.12} fill="#1a1a1a" />
        <Circle cx={r} cy={r * 1.15} r={r * 0.22} fill="#0284C7" opacity={0.5} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
});
