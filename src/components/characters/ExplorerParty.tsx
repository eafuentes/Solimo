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

interface ExplorerPartyProps {
  size?: 'compact' | 'hero';
  speechLine?: string;
}

export function ExplorerParty({ size = 'compact', speechLine }: ExplorerPartyProps) {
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

  const imageSize = size === 'hero' ? 200 : 88;

  return (
    <View style={[styles.container, size === 'compact' && styles.compact]}>
      {speechLine ? (
        <View style={styles.speechBubble}>
          <Text style={styles.speechText}>{speechLine}</Text>
        </View>
      ) : null}
      <Animated.View style={animatedStyle}>
        <Image
          source={require('../../../assets/characters/explorer-party.png')}
          style={{ width: imageSize, height: imageSize, borderRadius: size === 'hero' ? 24 : 16 }}
          resizeMode="cover"
          accessibilityLabel="Explorer and Little Buddy"
        />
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
  speechText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1a1a1a',
    textAlign: 'center',
  },
});
