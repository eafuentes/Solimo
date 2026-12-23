import React from 'react';
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/Text';
import { getIslandByActivityId } from '@/lib/islandMeta';
import type { ActivityId } from '@/types';
import { Art } from '@/components/art/StickerArt';

/**
 * One stop on a trail: a round sign on a post with the island's emoji. The
 * suggested stop is bigger, glows and has a bouncing 👇; a finished one has
 * a green ring and a flag.
 */
export function TrailStop({
  id,
  index,
  x,
  y,
  baseSize,
  done,
  isNext,
  pulse,
  onPress,
}: {
  id: ActivityId;
  index: number;
  x: number;
  y: number;
  baseSize: number;
  done: boolean;
  isNext: boolean;
  /** 0..1 loop shared by the trail */
  pulse: Animated.Value;
  onPress: (index: number) => void;
}) {
  const island = getIslandByActivityId(id);
  const size = isNext ? Math.round(baseSize * 1.12) : baseSize;
  const postH = size * 0.32;
  return (
    <View style={[styles.abs, { left: x - size / 2, top: y - size / 2 - postH * 0.6, width: size, alignItems: 'center' }]}>
      {isNext && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: size * 1.35,
              height: size * 1.35,
              borderRadius: size,
              top: -size * 0.175,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }],
            },
          ]}
        />
      )}
      <TouchableOpacity
        onPress={() => onPress(index)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Stop ${index + 1}: ${island.islandName}${done ? ', done. Play again' : ''}`}
        style={[
          styles.sign,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: Math.max(5, size * 0.07),
            borderColor: done ? '#22C55E' : isNext ? '#FFD93D' : '#FFFFFF',
          },
        ]}
      >
        <Art emoji={island.emoji} size={size * 0.66} />
        {done && (
          <View style={[styles.abs, { right: -size * 0.12, top: -size * 0.2 }]}>
            <Art emoji="🚩" size={size * 0.42} />
          </View>
        )}
      </TouchableOpacity>
      <View style={[styles.post, { width: size * 0.12, height: postH }]} />
      <View style={[styles.mound, { width: size * 0.8, height: size * 0.16, borderRadius: size }]} />
      {isNext && (
        <Animated.Text
          pointerEvents="none"
          style={[
            styles.abs,
            {
              fontSize: size * 0.38,
              width: size,
              textAlign: 'center',
              top: -size * 0.62,
              transform: [{ translateY: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) }],
            },
          ]}
        >
          👇
        </Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  halo: { position: 'absolute', backgroundColor: '#FFE873' },
  sign: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 6,
    zIndex: 2,
  },
  post: { backgroundColor: '#8B5A2B', marginTop: -4, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  mound: { backgroundColor: '#4E9F4C', marginTop: -4, opacity: 0.6 },
});
