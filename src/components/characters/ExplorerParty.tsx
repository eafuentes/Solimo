import React, { useEffect } from 'react';
import { View, Image, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { useAtomValue } from 'jotai';
import { CharacterMood, characterMoodAtom } from '@/atoms/characterMood';
import { useLayout } from '@/lib/layout';

/** Source art is portrait (571×1024). Show a square window over both faces. */
const ART_ASPECT = 571 / 1024;
const CROP_TOP = 0.12; // fraction of the art's height hidden above the frame

interface ExplorerPartyProps {
  size?: 'compact' | 'hero';
  speechLine?: string;
  /** Override the base size (before layout scaling). */
  baseSize?: number;
}

export function ExplorerParty({ size = 'compact', speechLine, baseSize }: ExplorerPartyProps) {
  const { s } = useLayout();
  const mood = useAtomValue(characterMoodAtom);
  const bob = useSharedValue(0);
  const cheerY = useSharedValue(0);
  const nudgeX = useSharedValue(0);

  useEffect(() => {
    bob.value = withRepeat(
      withSequence(withTiming(-4, { duration: 700 }), withTiming(0, { duration: 700 })),
      -1,
      true
    );
  }, [bob]);

  useEffect(() => {
    if (mood === 'cheer') {
      cheerY.value = withSequence(
        withSpring(-12, { damping: 6 }),
        withSpring(0, { damping: 8 })
      );
    }
    if (mood === 'nudge') {
      nudgeX.value = withSequence(
        withTiming(-6, { duration: 80 }),
        withTiming(6, { duration: 80 }),
        withTiming(0, { duration: 80 })
      );
    }
  }, [mood, cheerY, nudgeX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bob.value + cheerY.value },
      { translateX: nudgeX.value },
      { scale: mood === 'think' ? 0.96 : 1 },
    ],
  }));

  const frame = s(baseSize ?? (size === 'hero' ? 180 : 88));
  const artHeight = frame / ART_ASPECT;

  return (
    <View style={[styles.container, size === 'compact' && styles.compact]}>
      {speechLine ? (
        <View style={[styles.speechBubble, { maxWidth: s(260) }]}>
          <Text style={[styles.speechText, { fontSize: s(13) }]}>{speechLine}</Text>
        </View>
      ) : null}
      <Animated.View style={animatedStyle}>
        <View
          style={[
            styles.frame,
            { width: frame, height: frame, borderRadius: size === 'hero' ? s(28) : s(18) },
          ]}
        >
          <Image
            source={require('../../../assets/characters/explorer-party.png')}
            style={{ width: frame, height: artHeight, marginTop: -artHeight * CROP_TOP }}
            resizeMode="cover"
            accessibilityLabel="Explorer and Little Buddy"
          />
        </View>
      </Animated.View>
    </View>
  );
}

export function setMoodForAnswer(mood: CharacterMood): CharacterMood {
  return mood;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  compact: {
    paddingVertical: 4,
  },
  speechBubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 6,
    maxWidth: 260,
    borderWidth: 2,
    borderColor: '#FFD93D',
  },
  frame: {
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#BFE3F5',
  },
  speechText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1a1a1a',
    textAlign: 'center',
  },
});
