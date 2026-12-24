import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { GameScene } from '@/lib/gameScene';

/**
 * The island itself, behind its game: a light sky (so questions stay easy to
 * read), the island's own scenery along the bottom and sides, and a couple of
 * drifting clouds. Fixed in place while the game scrolls over it.
 */
export function IslandBackdrop({ scene, width, height }: { scene: GameScene; width: number; height: number }) {
  const W = width;
  const H = height;
  const groundY = H * 0.84;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={scene.sky[0]} />
            <Stop offset="1" stopColor={scene.sky[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />
        <Scenery id={scene.id} W={W} H={H} groundY={groundY} ground={scene.ground} />
      </Svg>
      {scene.id !== 'planets' && (
        <>
          <Cloud top={H * 0.1} size={Math.min(W, H) * 0.16} duration={46000} />
          <Cloud top={H * 0.24} size={Math.min(W, H) * 0.11} duration={62000} delayFrac={0.5} />
        </>
      )}
    </View>
  );
}

function Scenery({ id, W, H, groundY, ground }: { id: GameScene['id']; W: number; H: number; groundY: number; ground: string }) {
  const hill = (y: number, color: string, amp = 30) => (
    <Path d={`M0 ${y} Q ${W * 0.25} ${y - amp} ${W * 0.5} ${y} T ${W} ${y} V ${H} H 0 Z`} fill={color} />
  );
  switch (id) {
    case 'colors':
      return (
        <G>
          <G opacity={0.35} fill="none" strokeWidth={W * 0.035}>
            <Path d={`M ${W * 0.05} ${groundY} A ${W * 0.45} ${W * 0.45} 0 0 1 ${W * 0.95} ${groundY}`} stroke="#FF6B6B" />
            <Path d={`M ${W * 0.09} ${groundY} A ${W * 0.41} ${W * 0.41} 0 0 1 ${W * 0.91} ${groundY}`} stroke="#FFD93D" />
            <Path d={`M ${W * 0.13} ${groundY} A ${W * 0.37} ${W * 0.37} 0 0 1 ${W * 0.87} ${groundY}`} stroke="#4D96FF" />
          </G>
          {hill(groundY, ground)}
          {[0.08, 0.2, 0.33, 0.68, 0.8, 0.93].map((x, i) => (
            <Circle key={i} cx={W * x} cy={groundY + 30 + (i % 2) * 20} r={7} fill={['#FF8FB1', '#FFFFFF', '#FFD93D'][i % 3]} />
          ))}
        </G>
      );
    case 'shapes':
      return (
        <G>
          <Path d={`M ${-W * 0.1} ${groundY} L ${W * 0.2} ${H * 0.45} L ${W * 0.5} ${groundY} Z`} fill="#A7B6CC" />
          <Path d={`M ${W * 0.12} ${H * 0.53} L ${W * 0.2} ${H * 0.45} L ${W * 0.28} ${H * 0.53} Z`} fill="#FFFFFF" />
          <Path d={`M ${W * 0.45} ${groundY} L ${W * 0.8} ${H * 0.38} L ${W * 1.15} ${groundY} Z`} fill="#94A5BE" />
          <Path d={`M ${W * 0.71} ${H * 0.47} L ${W * 0.8} ${H * 0.38} L ${W * 0.89} ${H * 0.47} Z`} fill="#FFFFFF" />
          {hill(groundY, ground, 16)}
        </G>
      );
    case 'numbers':
      return (
        <G>
          {hill(groundY - 20, '#8CCB7A', 18)}
          <Rect x={0} y={groundY} width={W} height={H - groundY} fill={ground} />
          <Path d={`M0 ${groundY + 14} q 20 -8 40 0 t 40 0 t 40 0 t 40 0`} stroke="#BFE3FA" strokeWidth={3} fill="none" opacity={0.7} />
          {/* A broken bridge: its two ends reach out from the banks, the gap is what the child fixes */}
          {[0, 1].map((side) => {
            const x0 = side ? W : 0;
            const dir = side ? -1 : 1;
            return (
              <G key={side}>
                <Path d={`M ${x0} ${groundY - 34} L ${x0 + dir * W * 0.24} ${groundY - 44}`} stroke="#7A4A1E" strokeWidth={6} />
                {Array.from({ length: 4 }, (_, i) => (
                  <Rect
                    key={i}
                    x={x0 + dir * W * (0.015 + i * 0.058) - (side ? W * 0.05 : 0)}
                    y={groundY - 38 - i * 2.5}
                    width={W * 0.05}
                    height={12}
                    rx={3}
                    fill="#C98A4B"
                    stroke="#6B3F17"
                    strokeWidth={2}
                  />
                ))}
                <Rect x={x0 + dir * W * 0.235 - 4} y={groundY - 50} width={8} height={56} fill="#6B3F17" />
              </G>
            );
          })}
        </G>
      );
    case 'patterns':
      return (
        <G>
          {hill(groundY - 10, ground, 20)}
          <Ellipse cx={W * 0.5} cy={groundY + (H - groundY) * 0.55} rx={W * 0.48} ry={(H - groundY) * 0.42} fill="#7CC6E8" />
          {[0.2, 0.36, 0.52, 0.68, 0.84].map((x, i) => (
            <Ellipse key={i} cx={W * x} cy={groundY + (H - groundY) * (0.45 + (i % 2) * 0.18)} rx={W * 0.055} ry={10} fill="#9CA3AF" stroke="#6B7280" strokeWidth={2} />
          ))}
        </G>
      );
    case 'memory':
      return (
        <G>
          {hill(groundY, ground, 12)}
          {[0.05, 0.18, 0.82, 0.95].map((x, i) => (
            <G key={i}>
              <Rect x={W * x - 7} y={groundY - 70} width={14} height={80} fill="#7A4A1E" />
              <Path d={`M ${W * x} ${groundY - 150} L ${W * x + 46} ${groundY - 50} L ${W * x - 46} ${groundY - 50} Z`} fill={i % 2 ? '#2F7D45' : '#256B3A'} />
            </G>
          ))}
        </G>
      );
    case 'sorting':
      return (
        <G>
          <Rect x={0} y={groundY - 30} width={W} height={40} fill="#5FB3E3" />
          <Path d={`M0 ${groundY - 30} q 25 -10 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0 t 50 0`} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.6} />
          {hill(groundY, ground, 10)}
          <Path d={`M ${W * 0.88} ${groundY + 10} V ${groundY - 60}`} stroke="#8B5A2B" strokeWidth={6} />
          <Path d={`M ${W * 0.88 - 40} ${groundY - 50} Q ${W * 0.88} ${groundY - 95} ${W * 0.88 + 40} ${groundY - 50} Z`} fill="#FF8C42" />
        </G>
      );
    case 'logic':
      return (
        <G>
          <Path d={`M ${-W * 0.2} ${groundY} Q ${W * 0.3} ${H * 0.5} ${W * 0.8} ${groundY} Z`} fill="#7CCB82" />
          {hill(groundY, ground, 14)}
          <Path d={`M ${W * 0.3} ${H * 0.62} l 14 -26 l 14 26`} stroke="#1E3A8A" strokeWidth={4} fill="none" />
        </G>
      );
    case 'planets': {
      // Standing on the Moon: gray ground with craters, stars, a ringed planet
      const stars = [[0.08, 0.08], [0.22, 0.2], [0.4, 0.06], [0.62, 0.16], [0.9, 0.3], [0.06, 0.42], [0.94, 0.55], [0.14, 0.66], [0.86, 0.72]];
      return (
        <G>
          {stars.map(([x, y], i) => (
            <Path
              key={i}
              d={`M ${W * x} ${H * y - 7} L ${W * x + 2} ${H * y - 2} L ${W * x + 7} ${H * y} L ${W * x + 2} ${H * y + 2} L ${W * x} ${H * y + 7} L ${W * x - 2} ${H * y + 2} L ${W * x - 7} ${H * y} L ${W * x - 2} ${H * y - 2} Z`}
              fill="#FFFFFF"
              opacity={0.9}
            />
          ))}
          <G opacity={0.55}>
            <Ellipse cx={W * 0.86} cy={H * 0.12} rx={W * 0.13} ry={W * 0.03} stroke="#A78BFA" strokeWidth={5} fill="none" />
            <Circle cx={W * 0.86} cy={H * 0.12} r={W * 0.07} fill="#C4B5FD" />
          </G>
          {hill(groundY, ground, 18)}
          {[0.12, 0.38, 0.66, 0.88].map((x, i) => (
            <Ellipse key={i} cx={W * x} cy={groundY + 26 + (i % 2) * 24} rx={18 + (i % 3) * 8} ry={6 + (i % 3) * 2} fill="#7D78A8" />
          ))}
        </G>
      );
    }
    case 'pixels': {
      // A lagoon: calm water, a sandy shore, and little colored squares floating like confetti
      const blocks: Array<[number, number, string]> = [
        [0.07, 0.14, '#F472B6'], [0.9, 0.1, '#FACC15'], [0.16, 0.36, '#22C55E'], [0.86, 0.34, '#8B5CF6'],
        [0.05, 0.58, '#F97316'], [0.94, 0.62, '#3B82F6'],
      ];
      const b = Math.max(14, Math.min(W, H) * 0.035);
      return (
        <G>
          {blocks.map(([x, y, c], i) => (
            <Rect key={i} x={W * x - b / 2} y={H * y - b / 2} width={b} height={b} rx={b * 0.18} fill={c} opacity={0.55} transform={`rotate(${(i % 3) * 12 - 12} ${W * x} ${H * y})`} />
          ))}
          <Rect x={0} y={groundY - 34} width={W} height={60} fill="#67D7EA" />
          <Path d={`M0 ${groundY - 34} q 30 -10 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0`} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.6} />
          {hill(groundY + 6, ground, 12)}
          {[0.14, 0.34, 0.7, 0.88].map((x, i) => (
            <Rect key={`s${i}`} x={W * x} y={groundY + 22 + (i % 2) * 20} width={10} height={10} rx={2} fill={['#F472B6', '#3B82F6', '#22C55E', '#FACC15'][i]} opacity={0.8} />
          ))}
        </G>
      );
    }
    case 'dinos': {
      // Dinosaur Valley: a volcano far away, ferns, and dirt mounds
      const vx = W * 0.82;
      const vw = Math.min(W, H) * 0.34;
      const vh = vw * 0.6;
      return (
        <G>
          <Path d={`M ${vx - vw / 2} ${groundY} L ${vx - vw * 0.12} ${groundY - vh} H ${vx + vw * 0.12} L ${vx + vw / 2} ${groundY} Z`} fill="#C79A82" />
          <Path d={`M ${vx - vw * 0.12} ${groundY - vh} H ${vx + vw * 0.12} L ${vx} ${groundY - vh * 0.75} Z`} fill="#F4A261" />
          <Circle cx={vx + vw * 0.05} cy={groundY - vh - 18} r={12} fill="#D6D0C8" opacity={0.8} />
          <Circle cx={vx + vw * 0.12} cy={groundY - vh - 40} r={16} fill="#D6D0C8" opacity={0.6} />
          {hill(groundY, ground, 18)}
          {[0.08, 0.92].map((x, i) => (
            <G key={i} transform={`translate(${W * x} ${groundY + 30})`}>
              {[-60, -30, 0, 30, 60].map((a) => (
                <Path key={a} d="M0 0 Q-7 -26 0 -50 Q7 -26 0 0 Z" fill={a % 60 === 0 ? '#3E8E47' : '#5DBB63'} transform={`rotate(${a})`} />
              ))}
            </G>
          ))}
          {[0.3, 0.62].map((x, i) => (
            <Path key={`m${i}`} d={`M ${W * x - 30} ${groundY + 44} Q ${W * x} ${groundY + 14} ${W * x + 30} ${groundY + 44} Z`} fill="#9B6A3C" />
          ))}
        </G>
      );
    }
    case 'writing':
    default:
      return (
        <G>
          {hill(groundY, ground, 22)}
          <Path d={`M ${W * 0.1} ${H} Q ${W * 0.3} ${groundY + 20} ${W * 0.55} ${groundY + 40} T ${W} ${groundY + 10}`} stroke="#F6D58E" strokeWidth={22} fill="none" strokeLinecap="round" />
          {[0.12, 0.3, 0.75, 0.9].map((x, i) => (
            <Circle key={i} cx={W * x} cy={groundY + 18 + (i % 2) * 22} r={6} fill={i % 2 ? '#F472B6' : '#FFFFFF'} />
          ))}
        </G>
      );
  }
}

/** A soft cloud drifting across the sky, over and over */
function Cloud({ top, size, duration, delayFrac = 0 }: { top: number; size: number; duration: number; delayFrac?: number }) {
  const t = useRef(new Animated.Value(delayFrac)).current;
  useEffect(() => {
    // The first pass starts part-way across (so two clouds don't line up), then full passes
    const run = (from: number) => {
      t.setValue(from);
      Animated.timing(t, { toValue: 1, duration: duration * (1 - from), easing: Easing.linear, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) run(0);
        }
      );
    };
    run(delayFrac);
    return () => t.stopAnimation();
  }, [t, duration, delayFrac]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top,
        left: 0,
        opacity: 0.8,
        transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-size * 2, 1400] }) }],
      }}
    >
      <Svg width={size * 1.8} height={size}>
        <Ellipse cx={size * 0.9} cy={size * 0.65} rx={size * 0.85} ry={size * 0.3} fill="#FFFFFF" />
        <Circle cx={size * 0.65} cy={size * 0.45} r={size * 0.28} fill="#FFFFFF" />
        <Circle cx={size * 1.05} cy={size * 0.4} r={size * 0.34} fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
}
