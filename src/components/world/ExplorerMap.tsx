import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, Easing, LayoutChangeEvent } from 'react-native';
import { Text } from '@/components/Text';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect, Ellipse, Path, G } from 'react-native-svg';
import { ActivityId } from '@/types';
import { ISLANDS } from '@/lib/islandMeta';
import { growthLevel, islandDecorations } from '@/lib/islandGrowth';
import { MapPrizes } from './MapPrizes';
import { MapKaiten } from './MapKaiten';
import { MapLife } from './MapLife';
import { playEffect } from '@/lib/sfx';

/** How long the dive into an island takes before its game opens */
const DIVE_MS = 620;
const DIVE_SCALE = 2.6;

/** Map artwork coordinate space. The map always keeps this shape. */
const VB_W = 400;
const VB_H = 380;
const ASPECT = VB_H / VB_W;

interface ExplorerMapProps {
  todaysActivityId: ActivityId;
  completedToday: boolean;
  flaggedIslands: ActivityId[];
  onIslandPress: (activityId: ActivityId) => void;
  /** Cap the map height (two-column layouts); width shrinks to keep the shape. */
  maxHeight?: number;
  /** Finished quests per island — islands grow with visits */
  visits?: Partial<Record<ActivityId, number>>;
  /** Prizes from the Explorer Shop: they live (and move) on the map */
  prizes?: string[];
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * The explorer's world map.
 *
 * Sizes itself from the space its parent gives it (onLayout), not from the
 * window, so it is correct in one column on a phone, beside the quest panel on
 * an iPad, and while a foldable or Split View changes width.
 */
export function ExplorerMap({
  todaysActivityId,
  completedToday,
  flaggedIslands,
  onIslandPress,
  maxHeight,
  visits = {},
  prizes = [],
}: ExplorerMapProps) {
  const [boxWidth, setBoxWidth] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  // Diving into an island: the map zooms toward it and its color fills the frame
  const dive = useRef(new Animated.Value(0)).current;
  // Where the tapped island is, relative to the map's middle. These stay attached to
  // the views all the time: on iOS, a native animation can't drive a transform that
  // only appears once the animation has begun (the map just twitched).
  const offX = useRef(new Animated.Value(0)).current;
  const offY = useRef(new Animated.Value(0)).current;
  const [diveColor, setDiveColor] = useState('#FFFFFF');
  const diving = useRef(false);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w !== boxWidth) setBoxWidth(w);
  };

  let mapW = boxWidth;
  let mapH = mapW * ASPECT;
  if (maxHeight && mapH > maxHeight) {
    mapH = maxHeight;
    mapW = mapH / ASPECT;
  }

  const islandSize = Math.round(clamp(mapW * 0.17, 56, 116));
  const showLabels = mapW >= 460;
  const labelHeight = showLabels ? Math.round(islandSize * 0.32) : 0;
  const routePath = buildRoutePath();

  const diveInto = (id: ActivityId, x: number, y: number, color: string) => {
    if (diving.current) return;
    diving.current = true;
    dive.setValue(0);
    offX.setValue(x - mapW / 2);
    offY.setValue(y - mapH / 2);
    setDiveColor(color);
    void playEffect('tap', 0.5);
    void playEffect('whoosh', 0.55);
    // One frame later, so the ring's color is on screen before it grows
    requestAnimationFrame(() => {
      Animated.timing(dive, {
        toValue: 1,
        duration: DIVE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        onIslandPress(id);
        // Put the map back once the game screen has covered it
        setTimeout(() => {
          dive.setValue(0);
          diving.current = false;
        }, 700);
      });
    });
  };

  // Zoom so the tapped island ends up in the middle of the frame:
  // move it toward the middle (by its offset, growing with the zoom) while scaling up
  const zoom = dive.interpolate({ inputRange: [0, 1], outputRange: [1, DIVE_SCALE] });
  const pull = dive.interpolate({ inputRange: [0, 1], outputRange: [0, -DIVE_SCALE] });
  const zoomStyle = {
    transform: [
      { translateX: Animated.multiply(offX, pull) },
      { translateY: Animated.multiply(offY, pull) },
      { scale: zoom },
    ],
  };
  // In map units: at full zoom this still covers the whole frame
  const ringSize = (Math.hypot(mapW, mapH) * 2) / DIVE_SCALE;

  return (
    <View style={styles.wrapper} onLayout={onLayout}>
      {mapW > 0 && (
        <View
          style={[styles.mapFrame, { width: mapW, height: mapH, borderRadius: mapW * 0.07 }]}
          accessibilityRole="image"
          accessibilityLabel="Explorer map with eight learning islands"
        >
          <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
          <Svg width={mapW} height={mapH} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            <Defs>
              <LinearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#A5E4FA" />
                <Stop offset="100%" stopColor="#38A3D9" />
              </LinearGradient>
              <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFF3B0" stopOpacity="0.95" />
                <Stop offset="100%" stopColor="#FFF3B0" stopOpacity="0" />
              </RadialGradient>
            </Defs>

            <Rect x="0" y="0" width={VB_W} height={VB_H} fill="url(#sea)" />

            {/* Center lagoon with the compass rose */}
            <Ellipse cx="200" cy="190" rx="70" ry="54" fill="#C9F0FF" opacity={0.6} />
            <G opacity={0.55}>
              <Path d="M200 156 L208 190 L200 224 L192 190 Z" fill="#1E3A8A" />
              <Path d="M166 190 L200 182 L234 190 L200 198 Z" fill="#1E3A8A" />
            </G>

            {/* Sailing route between islands */}
            <Path
              d={routePath}
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeDasharray="2 8"
              strokeLinecap="round"
              fill="none"
              opacity={0.9}
            />

            {/* Island land */}
            {ISLANDS.map((island) => {
              const cx = island.mapX * VB_W;
              const cy = island.mapY * VB_H;
              const isToday = island.id === todaysActivityId;
              const visited = flaggedIslands.includes(island.id);
              // Land spreads out as the island grows
              const grow = growthLevel(visits[island.id] ?? 0);
              return (
                <G key={island.id}>
                  {isToday && !completedToday && (
                    <Ellipse cx={cx} cy={cy + 4} rx="58" ry="44" fill="url(#glow)" />
                  )}
                  <Ellipse cx={cx} cy={cy + 10} rx={40 + grow * 3} ry={24 + grow * 2} fill="#F6D98B" />
                  <Ellipse
                    cx={cx}
                    cy={cy + 6}
                    rx={33 + grow * 3}
                    ry={18 + grow * 2}
                    fill={visited || grow > 0 ? '#5BC77A' : '#9ADBA0'}
                  />
                </G>
              );
            })}
          </Svg>

          {/* Growth decorations (sprout, tree, house, friend, castle) */}
          {ISLANDS.flatMap((island) => {
            const decor = islandDecorations(island.id, visits[island.id] ?? 0);
            if (decor.length === 0) return [];
            const cx = island.mapX * mapW;
            // Same vertical center as the island button
            const cy = island.mapY * mapH - islandSize * 0.12;
            const size = Math.round(islandSize * 0.36);
            return decor.map((d, i) => (
              <Text
                key={`${island.id}-decor-${i}`}
                pointerEvents="none"
                style={[
                  styles.decoration,
                  {
                    fontSize: size,
                    left: clamp(cx + d.dx * islandSize - size / 2, 0, mapW - size),
                    top: clamp(cy + d.dy * islandSize - size / 2, 0, mapH - size),
                  },
                ]}
              >
                {d.emoji}
              </Text>
            ));
          })}

          <MapLife mapW={mapW} mapH={mapH} />
          <MapPrizes owned={prizes} mapW={mapW} mapH={mapH} islandSize={islandSize} />

          {ISLANDS.map((island) => {
            const isToday = island.id === todaysActivityId;
            const hasFlag = flaggedIslands.includes(island.id);
            const cx = island.mapX * mapW;
            const cy = island.mapY * mapH;
            // Wider slot when labels show, so names are not cut to the island's width
            const slotW = showLabels ? Math.round(islandSize * 1.8) : islandSize;
            const left = clamp(cx - slotW / 2, 4, mapW - slotW - 4);
            const top = clamp(cy - islandSize / 2 - islandSize * 0.12, 6, mapH - islandSize - labelHeight - 6);
            const badge = Math.round(islandSize * 0.34);

            const button = (
              <TouchableOpacity
                onPress={() => diveInto(island.id, cx, cy, island.accentColor)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${island.islandName} island${isToday ? ", today's quest" : ''}${
                  hasFlag ? ', flag planted' : ''
                }`}
                style={[
                  styles.islandTouch,
                  {
                    width: islandSize,
                    height: islandSize,
                    borderRadius: islandSize / 2,
                    borderWidth: Math.max(3, Math.round(islandSize * 0.05)),
                    borderColor: isToday ? '#FFD93D' : island.accentColor,
                  },
                ]}
              >
                <Text style={{ fontSize: Math.round(islandSize * 0.44) }}>{island.emoji}</Text>
                {hasFlag && (
                  <Text style={[styles.cornerBadge, { top: -badge * 0.3, right: -badge * 0.3, fontSize: badge * 0.8 }]}>
                    🚩
                  </Text>
                )}
                {isToday && !completedToday && (
                  <View
                    style={[
                      styles.todayDot,
                      { width: badge, height: badge, borderRadius: badge / 2, top: -badge * 0.25, left: -badge * 0.25 },
                    ]}
                  >
                    <Text style={[styles.todayDotText, { fontSize: badge * 0.6 }]}>!</Text>
                  </View>
                )}
                {isToday && completedToday && (
                  <Text style={[styles.doneBadge, { bottom: -badge * 0.35, fontSize: badge * 0.7 }]}>✅</Text>
                )}
              </TouchableOpacity>
            );

            return (
              <View
                key={island.id}
                style={[styles.islandWrap, { left, top, width: slotW }]}
                pointerEvents="box-none"
              >
                {isToday && !completedToday ? (
                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>{button}</Animated.View>
                ) : (
                  button
                )}
                {showLabels && (
                  <View style={styles.labelPill} pointerEvents="none">
                    <Text
                      style={[styles.labelText, { fontSize: Math.round(islandSize * 0.14) }]}
                      numberOfLines={1}
                    >
                      {island.islandName}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
          <MapKaiten todaysActivityId={todaysActivityId} mapW={mapW} mapH={mapH} islandSize={islandSize} />
            {/* Always mounted (invisible until a dive), centered on the tapped island */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.diveRing,
                {
                  width: ringSize,
                  height: ringSize,
                  borderRadius: ringSize / 2,
                  left: mapW / 2 - ringSize / 2,
                  top: mapH / 2 - ringSize / 2,
                  backgroundColor: diveColor,
                  opacity: dive.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.5, 1] }),
                  transform: [
                    { translateX: offX },
                    { translateY: offY },
                    // Starts as a glow the size of the island and spreads over the whole map
                    { scale: dive.interpolate({ inputRange: [0, 1], outputRange: [islandSize / ringSize, 1] }) },
                  ],
                },
              ]}
            />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

/** A closed loop through the islands in their map order. */
function buildRoutePath(): string {
  const pts = ISLANDS.map((i) => [i.mapX * VB_W, i.mapY * VB_H]);
  const ring = [...pts, pts[0]];
  return ring
    .map(([x, y], idx) => {
      if (idx === 0) return `M ${x} ${y + 8}`;
      const [px, py] = ring[idx - 1];
      // Curve slightly toward the center for a sailing-route feel
      const mx = (px + x) / 2 + (200 - (px + x) / 2) * 0.18;
      const my = (py + y) / 2 + (190 - (py + y) / 2) * 0.18;
      return `Q ${mx} ${my + 8} ${x} ${y + 8}`;
    })
    .join(' ');
}


const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
  },
  mapFrame: {
    overflow: 'hidden',
    backgroundColor: '#7DD3FC',
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  diveRing: {
    position: 'absolute',
    zIndex: 20,
  },
  islandWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  islandTouch: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  decoration: {
    position: 'absolute',
    textShadowColor: 'rgba(0,0,0,0.15)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  cornerBadge: {
    position: 'absolute',
  },
  doneBadge: {
    position: 'absolute',
  },
  todayDot: {
    position: 'absolute',
    backgroundColor: '#FFD93D',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDotText: {
    fontWeight: '900',
    color: '#1a1a1a',
  },
  labelPill: {
    marginTop: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  labelText: {
    fontWeight: '800',
    color: '#1E3A8A',
  },
});
