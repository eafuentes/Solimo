import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Path, Rect, Polygon, G, Defs, LinearGradient, Stop, ClipPath } from 'react-native-svg';
import { Text } from '@/components/Text';
import type { Picture, Region } from './pictures';

export const BLANK = '#FFFFFF';
export const OUTLINE = '#1F2937';
const AnimatedPath = Animated.createAnimatedComponent(Path);

const piecesCache = new Map<string, string[]>();
/** Split a path into its separate shapes ("M…Z M…Z") */
function piecesOf(d: string): string[] {
  let p = piecesCache.get(d);
  if (!p) {
    p = d.split(/(?=M)/).map((x) => x.trim()).filter(Boolean);
    piecesCache.set(d, p);
  }
  return p;
}

/** A finger-paint stroke, kept inside one region */
export interface PaintStroke {
  key: number;
  region: string;
  color: string;
  d: string;
  /** Brush width, in picture units */
  width: number;
}

/**
 * A coloring-book picture: every region is a tappable shape with a thick
 * outline. Used big (to color) and small (gallery thumbnails).
 */
export function PictureArt({
  picture,
  fills,
  width,
  onTapRegion,
  glowRegion,
  glow,
  glowColor = '#F59E0B',
  glowRegions,
  strokes,
}: {
  picture: Picture;
  fills: Record<string, string>;
  width: number;
  onTapRegion?: (r: Region) => void;
  /** A region to outline in pulsing gold */
  glowRegion?: Region | null;
  glow?: Animated.Value;
  /** Color of the glow line (the color being asked for, when it's named) */
  glowColor?: string;
  /** More regions to outline (the parts still white, while finishing the picture) */
  glowRegions?: Region[];
  /** Finger paint, each stroke kept inside the region it started in */
  strokes?: PaintStroke[];
}) {
  const painted = new Set((strokes ?? []).map((st) => st.region));
  const height = Math.round((width * 240) / 300);
  // Thinner lines on thumbnails so they don't look heavy
  const stroke = width < 160 ? 3.5 : 2.5;
  return (
    <Svg width={width} height={height} viewBox="0 0 300 240">
      {painted.size > 0 && (
        <Defs>
          {picture.regions
            .filter((r) => painted.has(r.id))
            .map((r) => (
              <ClipPath key={r.id} id={`clip-${picture.id}-${r.id}`}>
                {piecesOf(r.d).map((d, i) => (
                  <Path key={i} d={d} />
                ))}
              </ClipPath>
            ))}
        </Defs>
      )}
      <G>
        {/* Outline (twice as wide, half hidden) then the fill on top: a part made of
            overlapping shapes (a dino's body, neck and head) reads as one shape,
            with no seams inside it. */}
        {picture.regions.map((r) => {
          const onPress = onTapRegion ? () => onTapRegion(r) : undefined;
          // Each piece on its own: overlapping pieces drawn in opposite
          // directions would otherwise cut a hole where they meet
          const pieces = piecesOf(r.d);
          return (
            <G key={r.id}>
              {pieces.map((d, i) => (
                <Path key={`o${i}`} d={d} fill={OUTLINE} stroke={OUTLINE} strokeWidth={stroke * 2} strokeLinejoin="round" onPress={onPress} />
              ))}
              {pieces.map((d, i) => (
                <Path key={`f${i}`} d={d} fill={fills[r.id] ?? BLANK} onPress={onPress} />
              ))}
              {painted.has(r.id) && (
                <G clipPath={`url(#clip-${picture.id}-${r.id})`}>
                  {strokes!
                    .filter((st) => st.region === r.id)
                    .map((st) => (
                      <Path
                        key={st.key}
                        d={st.d}
                        fill="none"
                        stroke={st.color}
                        strokeWidth={st.width}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                </G>
              )}
            </G>
          );
        })}
        {/* An even frame around the page */}
        <Rect x={0} y={0} width={300} height={240} fill="none" stroke={OUTLINE} strokeWidth={stroke * 2} pointerEvents="none" />
        {glow &&
          glowRegions?.map((r) => (
            <AnimatedPath
              key={`g-${r.id}`}
              d={r.d}
              fill="none"
              stroke={glowColor}
              strokeWidth={5}
              strokeLinejoin="round"
              strokeOpacity={glow as unknown as number}
              pointerEvents="none"
            />
          ))}
        {glowRegion && glow && (
          // A dark edge under the line, so even a yellow line shows on white
          <AnimatedPath
            d={glowRegion.d}
            fill="none"
            stroke={OUTLINE}
            strokeWidth={10}
            strokeLinejoin="round"
            strokeOpacity={glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) as unknown as number}
            pointerEvents="none"
          />
        )}
        {glowRegion && glow && (
          <AnimatedPath
            d={glowRegion.d}
            fill="none"
            stroke={glowColor}
            strokeWidth={6}
            strokeLinejoin="round"
            strokeOpacity={glow as unknown as number}
            pointerEvents="none"
          />
        )}
      </G>
    </Svg>
  );
}

/** A crayon you can pick up: lifts when selected, glows when it's the hint */
export function Crayon({
  fill,
  label,
  selected,
  hint = false,
  rainbow = false,
  size,
  onPress,
}: {
  fill: string;
  label: string;
  selected: boolean;
  hint?: boolean;
  /** The magic crayon: striped in every color */
  rainbow?: boolean;
  size: number;
  onPress: () => void;
}) {
  const lift = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(lift, { toValue: selected ? 1 : 0, friction: 5, useNativeDriver: true }).start();
  }, [selected, lift]);

  useEffect(() => {
    if (!hint) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 550, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [hint, pulse]);

  const paint = rainbow ? 'url(#rainbowCrayon)' : fill;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} crayon`} hitSlop={4}>
      <Animated.View
        style={{
          alignItems: 'center',
          transform: [
            { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.35] }) },
            { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        }}
      >
        <View style={[selected && styles.crayonSelected, hint && styles.crayonHint, { borderRadius: 10, padding: 2 }]}>
          <Svg width={size} height={size * 2.1} viewBox="0 0 40 84">
            {rainbow && (
              <Defs>
                <LinearGradient id="rainbowCrayon" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#EF4444" />
                  <Stop offset="0.2" stopColor="#F97316" />
                  <Stop offset="0.4" stopColor="#FACC15" />
                  <Stop offset="0.6" stopColor="#22C55E" />
                  <Stop offset="0.8" stopColor="#3B82F6" />
                  <Stop offset="1" stopColor="#A855F7" />
                </LinearGradient>
              </Defs>
            )}
            <Polygon points="20,0 8,22 32,22" fill={paint} stroke={OUTLINE} strokeWidth={1.5} />
            <Rect x={8} y={22} width={24} height={60} rx={4} fill={paint} stroke={OUTLINE} strokeWidth={1.5} />
            <Rect x={8} y={36} width={24} height={20} fill="rgba(255,255,255,0.35)" />
          </Svg>
        </View>
        <Text
          numberOfLines={1}
          style={[styles.crayonLabel, { fontSize: Math.max(9, size * 0.25), maxWidth: size * 1.9 }, selected && styles.crayonLabelOn]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/** A burst of sparkles where a part was just colored */
export function Sparkle({ x, y, size }: { x: number; y: number; size: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        fontSize: size,
        opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
        transform: [
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.6] }) },
        ],
      }}
    >
      ✨
    </Animated.Text>
  );
}

/** A gently pulsing value for target glows */
export function useGlow(active: boolean, restartKey?: unknown): Animated.Value {
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) {
      glow.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0.2, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, glow, restartKey]);
  return glow;
}

export const coloringStyles = StyleSheet.create({
  paper: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  crayonBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-end',
    backgroundColor: '#FDE68A',
    borderWidth: 3,
    borderColor: '#F59E0B',
    marginTop: 6,
  },
});

const styles = StyleSheet.create({
  crayonSelected: { backgroundColor: 'rgba(255,255,255,0.9)' },
  crayonHint: { borderWidth: 3, borderColor: '#F59E0B', backgroundColor: 'rgba(255,255,255,0.7)' },
  crayonLabel: { marginTop: 2, fontWeight: '800', color: '#78350F', textTransform: 'uppercase', textAlign: 'center' },
  crayonLabelOn: { color: '#1D4ED8' },
});
