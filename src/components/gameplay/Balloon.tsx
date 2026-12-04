import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Ellipse, Path, Polygon } from 'react-native-svg';

/**
 * Buddy's balloon, drawn so it can really be painted (an emoji can't change
 * color). When the right color goes on, it floats up and sways.
 */
export function Balloon({ color, size, celebrate }: { color: string; size: number; celebrate: number }) {
  const lift = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const fill = useRef(new Animated.Value(1)).current;

  // A little "fwoomp" whenever the paint changes
  useEffect(() => {
    fill.setValue(0.85);
    Animated.spring(fill, { toValue: 1, friction: 3, tension: 140, useNativeDriver: true }).start();
  }, [color, fill]);

  useEffect(() => {
    if (!celebrate) return;
    lift.setValue(0);
    sway.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(lift, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(lift, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 500, useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]),
    ]).start();
  }, [celebrate, lift, sway]);

  const w = size;
  const h = size * 1.5;
  return (
    <Animated.View
      style={{
        transform: [
          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.45] }) },
          { rotate: sway.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] }) },
          { scale: fill },
        ],
      }}
      accessibilityLabel="Buddy's balloon"
    >
      <Svg width={w} height={h} viewBox="0 0 100 150">
        <Path d="M50 98 C 46 112, 56 122, 48 134 S 52 146, 50 150" stroke="#64748B" strokeWidth={2} fill="none" />
        <Polygon points="44,100 56,100 50,92" fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={1.5} />
        <Ellipse cx={50} cy={50} rx={40} ry={46} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth={2} />
        <Ellipse cx={36} cy={32} rx={9} ry={15} fill="rgba(255,255,255,0.55)" transform="rotate(-25 36 32)" />
      </Svg>
    </Animated.View>
  );
}
