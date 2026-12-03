import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  Animated,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Ellipse,
  Path,
  Circle,
} from 'react-native-svg';
import { ActivityId } from '@/types';
import { ISLANDS } from '@/lib/islandMeta';

interface ExplorerMapProps {
  todaysActivityId: ActivityId;
  completedToday: boolean;
  streakCount: number;
  flaggedIslands: ActivityId[];
  onIslandPress: (activityId: ActivityId) => void;
  onFreePlayPress: () => void;
}

export function ExplorerMap({
  todaysActivityId,
  completedToday,
  streakCount,
  flaggedIslands,
  onIslandPress,
  onFreePlayPress,
}: ExplorerMapProps) {
  const { width } = useWindowDimensions();
  const mapHeight = Math.min(width * 1.05, 420);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const streakStones = Math.min(streakCount, 7);

  return (
    <View style={styles.wrapper}>
      <View style={[styles.mapFrame, { height: mapHeight }]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 380" preserveAspectRatio="xMidYMid meet">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFE8B0" />
              <Stop offset="55%" stopColor="#FFF9E6" />
              <Stop offset="100%" stopColor="#C8E6C9" />
            </LinearGradient>
            <LinearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#7DD3FC" />
              <Stop offset="100%" stopColor="#0284C7" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="240" fill="url(#sky)" />
          <Ellipse cx="70" cy="90" rx="48" ry="48" fill="#FFD93D" opacity={0.85} />
          <Rect x="0" y="220" width="400" height="160" fill="url(#sea)" />
          <Path
            d="M 0 230 Q 100 210 200 225 T 400 230 L 400 380 L 0 380 Z"
            fill="#86EFAC"
            opacity={0.9}
          />
          <Path
            d="M 30 250 Q 120 235 200 248 T 370 252"
            stroke="#FFD93D"
            strokeWidth="4"
            strokeDasharray="10 8"
            fill="none"
            opacity={0.7}
          />
          {streakCount > 0 && (
            <Circle cx="200" cy="340" r="22" fill="#F59E0B" opacity={0.35} />
          )}
        </Svg>

        {ISLANDS.map((island) => {
          const isToday = island.id === todaysActivityId;
          const hasFlag = flaggedIslands.includes(island.id);
          const left = island.mapX * (width - 48);
          const top = island.mapY * mapHeight;

          const touch = (
            <TouchableOpacity
              onPress={() => onIslandPress(island.id)}
              activeOpacity={0.85}
              accessibilityLabel={`${island.islandName} island`}
              style={[
                styles.islandTouch,
                {
                  borderColor: isToday ? '#FFD93D' : island.accentColor,
                  backgroundColor: isToday ? '#FFFFFF' : 'rgba(255,255,255,0.92)',
                },
              ]}
            >
              <Text style={styles.islandEmoji}>{island.emoji}</Text>
              {hasFlag && <Text style={styles.flagBadge}>🚩</Text>}
              {isToday && !completedToday && (
                <View style={styles.todayDot}>
                  <Text style={styles.todayDotText}>!</Text>
                </View>
              )}
              {isToday && completedToday && <Text style={styles.doneBadge}>✅</Text>}
            </TouchableOpacity>
          );

          if (isToday && !completedToday) {
            return (
              <Animated.View
                key={island.id}
                style={[
                  styles.islandAnimatedWrap,
                  { left, top, transform: [{ scale: pulseAnim }] },
                ]}
              >
                {touch}
              </Animated.View>
            );
          }

          return (
            <View key={island.id} style={[styles.islandStaticWrap, { left, top }]}>
              {touch}
            </View>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <Text style={styles.legendText}>
          {completedToday ? "Today's quest complete!" : "Today's island glows — tap to play!"}
        </Text>
      </View>

      {streakCount > 0 && (
        <View style={styles.campfireRow}>
          <Text style={styles.campfireEmoji}>🔥</Text>
          <View style={styles.stonePath}>
            {Array.from({ length: streakStones }, (_, i) => (
              <View key={i} style={styles.pathStone} />
            ))}
          </View>
          <Text style={styles.streakLabel}>{streakCount} day streak</Text>
        </View>
      )}

      <TouchableOpacity onPress={onFreePlayPress} style={styles.freePlayButton} activeOpacity={0.85}>
        <Text style={styles.freePlayText}>🧭 Visit any island</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
  },
  mapFrame: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#E0F2FE',
    borderWidth: 3,
    borderColor: '#7DD3FC',
  },
  islandStaticWrap: {
    position: 'absolute',
    width: 64,
    height: 64,
  },
  islandTouch: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
  },
  islandAnimatedWrap: {
    position: 'absolute',
    width: 64,
    height: 64,
  },
  islandEmoji: {
    fontSize: 28,
  },
  flagBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    fontSize: 16,
  },
  doneBadge: {
    position: 'absolute',
    bottom: -6,
    fontSize: 14,
  },
  todayDot: {
    position: 'absolute',
    top: -6,
    left: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFD93D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDotText: {
    fontWeight: '900',
    fontSize: 14,
    color: '#1a1a1a',
  },
  legendRow: {
    marginTop: 12,
    paddingHorizontal: 8,
  },
  legendText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0284C7',
    textAlign: 'center',
  },
  campfireRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    backgroundColor: '#FEF08A',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  campfireEmoji: {
    fontSize: 22,
  },
  stonePath: {
    flexDirection: 'row',
    gap: 4,
  },
  pathStone: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#92400E',
    opacity: 0.7,
  },
  streakLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  freePlayButton: {
    marginTop: 16,
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 24,
    minWidth: 260,
  },
  freePlayText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
});
