import React, { useEffect, useRef, useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { useAtomValue } from 'jotai';
import { CharacterMood, characterMoodAtom, celebrationTickAtom } from '@/atoms/characterMood';
import { useLayout } from '@/lib/layout';

/** Source art is portrait (571×1024). Show a square window over both faces. */
const ART_ASPECT = 571 / 1024;
const CROP_TOP = 0.12; // fraction of the art's height hidden above the frame

/** What the explorers say and show when the child answers */
const CHEERS: Array<[string, string]> = [
  ['🎉', 'Yes! You got it!'],
  ['⭐', 'Wow, super!'],
  ['🙌', 'High five!'],
  ['👏', 'Great job, explorer!'],
  ['💯', 'Nailed it!'],
];
const NUDGES: Array<[string, string]> = [
  ['🤔', 'Hmm… try again!'],
  ['💪', 'You can do it!'],
  ['🧭', 'Almost! Look again.'],
];
/** No answer for a while: a calm, no-pressure reminder (once per question) */
const IDLE_MS = 15000;
const IDLE_LINE: [string, string] = ['🐢', 'Take your time!'];

interface ExplorerPartyProps {
  size?: 'compact' | 'hero';
  speechLine?: string;
  /** Override the base size (before layout scaling). */
  baseSize?: number;
  /** In a game: react to answers and encourage when the child is stuck */
  reactive?: boolean;
}

export function ExplorerParty({ size = 'compact', speechLine, baseSize, reactive = false }: ExplorerPartyProps) {
  const { s } = useLayout();
  const mood = useAtomValue(characterMoodAtom);
  const celebrationTick = useAtomValue(celebrationTickAtom);
  const bob = useSharedValue(0);
  const cheerY = useSharedValue(0);
  const nudgeX = useSharedValue(0);
  const tilt = useSharedValue(0);
  const badgeScale = useSharedValue(0);
  // Current reaction: [badge emoji, line]; shown briefly, then back to the speech line
  const [reaction, setReaction] = useState<[string, string] | null>(null);
  const nudgeCount = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showReaction = (r: [string, string], ms: number) => {
    setReaction(r);
    badgeScale.value = withSequence(withSpring(1.25, { damping: 5 }), withSpring(1, { damping: 8 }));
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      badgeScale.value = withTiming(0, { duration: 180 });
      setReaction(null);
    }, ms);
  };

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  // Stuck for a while? One calm reminder; the clock restarts on every answer
  useEffect(() => {
    if (!reactive || mood !== 'idle') return;
    const t = setTimeout(() => showReaction(IDLE_LINE, 3000), IDLE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reactive, mood, celebrationTick]);

  useEffect(() => {
    bob.value = withRepeat(
      withSequence(withTiming(-4, { duration: 700 }), withTiming(0, { duration: 700 })),
      -1,
      true
    );
  }, [bob]);

  useEffect(() => {
    if (mood === 'cheer') {
      // A happy hop with a little wiggle
      cheerY.value = withSequence(
        // Smaller hop when tucked into the top bar (no bubble), so it stays on screen
        withSpring(-s(speechLine ? 18 : 6), { damping: 5 }),
        withSpring(0, { damping: 8 })
      );
      tilt.value = withSequence(
        withTiming(-8, { duration: 110 }),
        withTiming(8, { duration: 110 }),
        withTiming(-4, { duration: 110 }),
        withTiming(0, { duration: 110 })
      );
      if (reactive) showReaction(CHEERS[celebrationTick % CHEERS.length], 1400);
    }
    if (mood === 'nudge') {
      // A thoughtful head tilt, not a "no" shake
      nudgeX.value = withSequence(
        withTiming(-4, { duration: 90 }),
        withTiming(0, { duration: 90 })
      );
      tilt.value = withSequence(withTiming(-10, { duration: 160 }), withTiming(-10, { duration: 500 }), withTiming(0, { duration: 220 }));
      if (reactive) showReaction(NUDGES[nudgeCount.current++ % NUDGES.length], 1600);
    }
    if (mood === 'hint') {
      // Lean toward the answers and whisper a clue
      tilt.value = withSequence(withTiming(8, { duration: 200 }), withTiming(8, { duration: 900 }), withTiming(0, { duration: 250 }));
      if (reactive) showReaction(['👀', 'Psst… try the glowing one!'], 2600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood, celebrationTick]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: bob.value + cheerY.value },
      { translateX: nudgeX.value },
      { rotate: `${tilt.value}deg` },
      { scale: mood === 'think' ? 0.96 : 1 },
    ],
  }));
  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: badgeScale.value }] }));

  const frame = s(baseSize ?? (size === 'hero' ? 180 : 88));
  const artHeight = frame / ART_ASPECT;

  return (
    <View style={[styles.container, size === 'compact' && styles.compact]}>
      {speechLine ? (
        <View
          style={[styles.speechBubble, { maxWidth: s(260) }, reaction && styles.reactionBubble]}
          accessibilityLiveRegion="polite"
        >
          <Text style={[styles.speechText, { fontSize: s(13) }]}>{reaction ? reaction[1] : speechLine}</Text>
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
        {reactive && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.badge,
              // Lower corner, clear of the speech bubble above
              {
                width: frame * 0.42,
                height: frame * 0.42,
                borderRadius: frame * 0.21,
                bottom: -frame * 0.08,
                // In the top bar the portrait sits at the screen's right edge: badge goes left
                ...(speechLine ? { right: -frame * 0.22 } : { left: -frame * 0.3 }),
              },
              badgeStyle,
            ]}
          >
            <Text style={{ fontSize: frame * 0.24 }}>{reaction?.[0] ?? ''}</Text>
          </Animated.View>
        )}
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
  reactionBubble: {
    borderColor: '#A78BFA',
    backgroundColor: '#F5F3FF',
  },
  badge: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FDE68A',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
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
