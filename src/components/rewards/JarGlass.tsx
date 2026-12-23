import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Text } from '@/components/Text';
import { Art } from '@/components/art/StickerArt';

/**
 * The glass ticket jar: a lid, golden tickets filling up from the bottom, the
 * count on the front. A `bump` value makes it wobble when a ticket lands.
 */
export function JarGlass({
  width,
  height,
  fill,
  count,
  bump,
}: {
  width: number;
  height: number;
  /** 0..1: how full the jar is (progress to the goal) */
  fill: number;
  count: number;
  bump?: Animated.Value;
}) {
  const level = useRef(new Animated.Value(fill)).current;
  useEffect(() => {
    Animated.spring(level, { toValue: fill, friction: 7, useNativeDriver: false }).start();
  }, [fill, level]);

  const wobble = bump
    ? {
        transform: [
          { scale: bump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          { rotate: bump.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-5deg', '4deg'] }) },
        ],
      }
    : undefined;

  return (
    <Animated.View style={[{ alignItems: 'center' }, wobble]}>
      <View style={[styles.lid, { width: width * 0.7, height: height * 0.11, borderRadius: height * 0.04 }]} />
      <View style={[styles.jar, { width, height, borderRadius: width * 0.28 }]}>
        <Animated.View
          style={[styles.jarFill, { height: level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
        />
        {/* A shine down the glass */}
        <View style={[styles.shine, { left: width * 0.12, top: height * 0.12, width: width * 0.1, height: height * 0.5, borderRadius: width }]} />
        <Text style={[styles.count, { fontSize: width * 0.3 }]}>{count}</Text>
        <Art emoji="🎟" size={width * 0.3} />
      </View>
    </Animated.View>
  );
}

/** Wobble a jar's `bump` value: a ticket just landed */
export function bumpJar(bump: Animated.Value) {
  bump.setValue(0);
  Animated.sequence([
    Animated.timing(bump, { toValue: 1, duration: 110, useNativeDriver: true }),
    Animated.spring(bump, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
  ]).start();
}

const styles = StyleSheet.create({
  lid: { backgroundColor: '#B45309' },
  jar: {
    borderWidth: 3,
    borderColor: '#93C5FD',
    backgroundColor: 'rgba(219, 234, 254, 0.6)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jarFill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FCD34D' },
  shine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.55)' },
  count: { fontWeight: '900', color: '#78350F' },
});
