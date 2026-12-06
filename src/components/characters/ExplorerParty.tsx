import React, { useEffect, useRef, useState } from 'react';
import { View, Image, StyleSheet, Pressable, Animated as RNAnimated, Easing, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/Text';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing as ReEasing,
} from 'react-native-reanimated';
import { useAtomValue } from 'jotai';
import { CharacterMood, characterMoodAtom, celebrationTickAtom } from '@/atoms/characterMood';
import { useLayout } from '@/lib/layout';
import { isSpeaking, say } from '@/lib/speech';
import { playEffect } from '@/lib/sfx';

/** Kaiten and Little Buddy cut out of the painting, with a white sticker edge (357×800) */
const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const CUTOUT_ASPECT = 357 / 800;
/** Full body is this many times the old square portrait's height */
const BODY_SCALE = 1.3;
/** Below this size there is no room for the whole body: show head and shoulders */
const BUST_BELOW = 60;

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
/** Tap the explorers: they play back. Some lines are Little Buddy's. */
const TAP_LINES: Array<[string, string]> = [
  ['😆', 'Hehe, that tickles!'],
  ['👶', 'Goo goo! Little Buddy says hi!'],
  ['🙌', 'High five, explorer!'],
  ['🧭', "Let's find treasure!"],
  ['🤸', 'Boing boing!'],
  ['👶', 'Ba-ba! Little Buddy wants to play!'],
  ['🎒', 'My backpack is full of snacks!'],
  ['🐸', 'Ribbit! Just kidding, I am not a frog.'],
  ['⭐', 'You are my favorite explorer!'],
  ['👶', 'Hee hee! Do it again!'],
];
/** Answers in a row: the explorers get more and more excited */
const STREAK_LINES: Record<number, [string, string]> = {
  3: ['🔥', "Three in a row! You're on fire!"],
  5: ['🤩', 'Five in a row! Super explorer!'],
  8: ['🏆', 'Eight in a row! Unstoppable!'],
};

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
  const tapCount = useRef(0);
  const streak = useRef(0);
  const [bursts, setBursts] = useState<Array<{ key: number; emojis: string[] }>>([]);
  const breathe = useSharedValue(1);
  const frameRef = useRef(88);
  // Looking around: turns to face the other way now and then
  const facing = useSharedValue(1);
  // Hops in from the side when the screen opens
  const enterX = useSharedValue(0);

  /** Hearts, stars or sparkles float up out of the portrait */
  const burst = (emojis: string[]) => {
    const key = Date.now() + Math.random();
    setBursts((b) => [...b.slice(-2), { key, emojis }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.key !== key)), 1300);
  };

  const hop = (height: number) => {
    cheerY.value = withSequence(withSpring(-height, { damping: 5 }), withSpring(0, { damping: 8 }));
  };

  const onTap = () => {
    const line = TAP_LINES[tapCount.current++ % TAP_LINES.length];
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Boing: squash, then stretch up
    breathe.value = withSequence(withTiming(0.88, { duration: 90 }), withSpring(1, { damping: 4, stiffness: 220 }));
    void playEffect('hop', 0.5);
    hop(s(speechLine ? 14 : 5));
    tilt.value = withSequence(withTiming(6, { duration: 90 }), withTiming(-6, { duration: 90 }), withTiming(0, { duration: 90 }));
    burst(line[0] === '👶' ? ['💕', '🍼', '💕'] : ['❤️', '⭐', '💛']);
    showReaction(line, 2000);
    // Talk back, but never over a question or praise
    if (!isSpeaking()) void say(line[1], 'chat');
  };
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

  // Alive: gentle breathing, and every few seconds a little wiggle
  useEffect(() => {
    breathe.value = withRepeat(withSequence(withTiming(1.03, { duration: 1400 }), withTiming(1, { duration: 1400 })), -1, true);
    // Every few seconds something small: a wiggle, a look the other way, a happy hop
    let n = 0;
    const idle = setInterval(() => {
      const kind = n++ % 3;
      if (kind === 0) {
        tilt.value = withSequence(withTiming(-5, { duration: 140 }), withTiming(5, { duration: 140 }), withTiming(0, { duration: 140 }));
      } else if (kind === 1) {
        // Turn around (squash through the middle, like a paper puppet), look, turn back
        facing.value = withSequence(
          withTiming(-1, { duration: 260 }),
          withTiming(-1, { duration: 1400 }),
          withTiming(1, { duration: 260 })
        );
      } else {
        cheerY.value = withSequence(
          withTiming(-frameRef.current * 0.1, { duration: 160 }),
          withSpring(0, { damping: 7 }),
          withTiming(-frameRef.current * 0.06, { duration: 130 }),
          withSpring(0, { damping: 8 })
        );
      }
    }, 5000 + Math.random() * 2500);
    return () => clearInterval(idle);
  }, [breathe, tilt, facing, cheerY]);

  // Entrance: hop in from the side
  useEffect(() => {
    enterX.value = -frameRef.current * 1.2;
    enterX.value = withTiming(0, { duration: 700, easing: ReEasing.out(ReEasing.quad) });
    cheerY.value = withSequence(
      withTiming(-frameRef.current * 0.12, { duration: 175 }),
      withTiming(0, { duration: 175 }),
      withTiming(-frameRef.current * 0.1, { duration: 175 }),
      withTiming(0, { duration: 175 }),
      withSpring(0)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bob.value = withRepeat(
      withSequence(withTiming(-4, { duration: 700 }), withTiming(0, { duration: 700 })),
      -1,
      true
    );
  }, [bob]);

  useEffect(() => {
    if (mood === 'cheer') {
      streak.current += 1;
      const special = STREAK_LINES[streak.current];
      // A happy hop (smaller when tucked into the top bar, so it stays on screen)
      hop(s((speechLine ? 18 : 6) * (special ? 1.5 : 1)));
      if (streak.current >= 5 && special) {
        // A full spin for a big streak
        tilt.value = withSequence(withTiming(360, { duration: 600, easing: ReEasing.out(ReEasing.quad) }), withTiming(0, { duration: 0 }));
      } else {
        tilt.value = withSequence(
          withTiming(-8, { duration: 110 }),
          withTiming(8, { duration: 110 }),
          withTiming(-4, { duration: 110 }),
          withTiming(0, { duration: 110 })
        );
      }
      burst(special ? ['🔥', '⭐', '🎉', '⭐', '🔥'] : ['⭐', '✨', '⭐']);
      if (reactive) showReaction(special ?? CHEERS[celebrationTick % CHEERS.length], special ? 2200 : 1400);
    }
    if (mood === 'nudge') {
      streak.current = 0;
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
      { translateX: nudgeX.value + enterX.value },
      { rotate: `${tilt.value}deg` },
      { scaleX: facing.value },
      // Breathing stretches up a little more than out: stands, doesn't swell
      { scaleY: (mood === 'think' ? 0.96 : 1) * breathe.value },
      { scale: mood === 'think' ? 0.98 : 1 },
    ],
  }));
  // The shadow on the ground shrinks as they jump
  const shadowStyle = useAnimatedStyle(() => {
    const up = Math.min(1, Math.max(0, -(bob.value + cheerY.value) / Math.max(frameRef.current * 0.3, 1)));
    return {
      opacity: 0.16 - up * 0.08,
      transform: [{ translateX: enterX.value }, { scaleX: 1 - up * 0.45 }],
    };
  });
  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: badgeScale.value }] }));

  const frame = s(baseSize ?? (size === 'hero' ? 180 : 88));
  frameRef.current = frame;
  const bust = frame < s(BUST_BELOW);
  // Whole body standing free; in a tight spot, head and shoulders
  const figH = bust ? frame : frame * BODY_SCALE;
  const figW = bust ? frame : figH * CUTOUT_ASPECT;
  const artW = bust ? frame * 1.25 : figW;
  const artH = artW / CUTOUT_ASPECT;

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
      <View>
      {!bust && (
        <Animated.View
          pointerEvents="none"
          style={[styles.shadow, { width: figW * 0.8, height: figW * 0.13, borderRadius: figW, left: figW * 0.1, bottom: -figW * 0.02 }, shadowStyle]}
        />
      )}
      <Animated.View style={[animatedStyle, { transformOrigin: 'center bottom' }]}>
        <Pressable onPress={onTap} hitSlop={8} accessibilityRole="button" accessibilityLabel="Play with Explorer and Little Buddy">
        <View style={{ width: figW, height: figH, overflow: bust ? 'hidden' : 'visible', borderRadius: bust ? frame / 2 : 0 }}>
          <Image
            source={CUTOUT}
            style={{ width: artW, height: artH, marginLeft: (figW - artW) / 2, marginTop: bust ? -artH * 0.02 : 0 }}
            resizeMode="contain"
            accessibilityLabel="Kaiten and Little Buddy"
          />
        </View>
        </Pressable>
        {bursts.map((b) => (
          <Burst
            key={b.key}
            emojis={b.emojis}
            size={Math.max(16, frame * 0.28)}
            spread={frame}
            // Under a speech bubble: fan out to the sides. In the top bar: fall down and left, onto the screen.
            down={!speechLine}
          />
        ))}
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
    </View>
  );
}

/** A little fountain of emoji rising out of the portrait */
function Burst({ emojis, size, spread, down }: { emojis: string[]; size: number; spread: number; down: boolean }) {
  const t = useRef(new RNAnimated.Value(0)).current;
  useEffect(() => {
    RNAnimated.timing(t, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {emojis.map((e, i) => {
        // Fan around the portrait: from one side, over the shoulders, to the other
        const n = Math.max(emojis.length - 1, 1);
        const angle = down ? Math.PI * (0.55 + (0.4 * i) / n) : Math.PI * (1.05 + (0.9 * i) / n);
        const x = Math.cos(angle) * spread * (down ? 1.1 : 0.95);
        const y = Math.sin(angle) * spread * (down ? 0.9 : 0.35);
        return (
          <RNAnimated.Text
            key={i}
            style={{
              position: 'absolute',
              alignSelf: 'center',
              top: '55%', // from the chest, so the happy face stays visible
              fontSize: size,
              opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
                { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.15, 0.9] }) },
              ],
            }}
          >
            {e}
          </RNAnimated.Text>
        );
      })}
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
  shadow: {
    position: 'absolute',
    backgroundColor: '#0F172A',
  },
  speechText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1a1a1a',
    textAlign: 'center',
  },
});
