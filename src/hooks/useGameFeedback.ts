import { useRef, useEffect, useCallback } from 'react';
import { Animated, Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { speak as speakText, estimateSpeechMs, waitForSilence } from '@/lib/speech';
import * as Haptics from 'expo-haptics';
import { useSetAtom } from 'jotai';
import { playCorrectSfx, playWrongSfx } from '../lib/sfx';
import { characterMoodAtom, celebrationTickAtom } from '@/atoms/characterMood';

/**
 * Voice settings tuned for children's engagement
 * - question: Warm, playful, slower pace — sounds like a friendly cartoon character
 * - success: High energy celebration voice
 * - encouragement: Gentle, supportive tone for wrong answers
 */
export const VOICE_PRESETS = {
  question: { pitch: 1.38, rate: 0.82 },
  success: { pitch: 1.45, rate: 0.88 },
  encouragement: { pitch: 1.35, rate: 0.82 },
} as const;

/** Positive reinforcement messages - varied to keep kids engaged */
const SUCCESS_MESSAGES = [
  (label: string) => `${label}! Yay!`,
  (label: string) => `${label}! Yes!`,
  (label: string) => `${label}! Nice!`,
  (label: string) => `${label}! Awesome!`,
  (label: string) => `${label}! Cool!`,
  (label: string) => `${label}! Wow!`,
  (label: string) => `${label}! Amazing!`,
  (label: string) => `${label}! You did it!`,
  (label: string) => `${label}! Super!`,
  (label: string) => `${label}! Fantastic!`,
];

/** Pattern-style encouragement (no label context needed) */
const GENERIC_ENCOURAGEMENT = [
  'Nice try! You can do it!',
  'So close! Keep going!',
  'Great effort! Try again!',
  "You've got this!",
  'Almost there! Give it another go!',
  'Boop! Let’s try again!',
  'Ooh, close! Try once more!',
  'Keep going! You’re doing great!',
  'Let’s give it another go!',
  'Nice effort! Try again!',
];

const GENERIC_SUCCESS = [
  'Yes! Correct!',
  'Nice! You got it!',
  'Yay! Perfect!',
  'Awesome job!',
  'Cool! You did it!',
  'Wow! Great job!',
  'Amazing! Nailed it!',
  'Fantastic! Keep going!',
];

/**
 * Minimum time on a correct answer before moving on, so the payoff (the
 * item landing, the balloon painting, the sparkles) is seen even with the
 * voice off.
 */
const MIN_CELEBRATION_MS = 1200;

async function enjoyTheMoment(startedAt: number): Promise<void> {
  const left = MIN_CELEBRATION_MS - (Date.now() - startedAt);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatLabel(label: string): string {
  if (!label) return label;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * How many wrong attempts before the correct answer is revealed.
 * Lower difficulty = more help. Higher difficulty = more independence.
 */
export function getHintThreshold(difficulty: 1 | 2 | 3): number {
  return difficulty; // diff 1 → reveal after 1 wrong, diff 3 → after 3
}

/**
 * Reusable game feedback hook
 * Handles speech, animations, and answer processing for all game types.
 * Designed with child psychology principles:
 * - Immediate positive feedback on correct answers
 * - Gentle encouragement (never shame) on wrong answers
 * - Auto-speak questions for pre-readers
 * - Consistent animation patterns across games
 */
export function useGameFeedback() {
  const setCharacterMood = useSetAtom(characterMoodAtom);
  const bumpCelebration = useSetAtom(celebrationTickAtom);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;

  const triggerCelebrate = useCallback(() => {
    setCharacterMood('cheer');
    bumpCelebration((n) => n + 1);
    setTimeout(() => setCharacterMood('idle'), 1200);
  }, [setCharacterMood, bumpCelebration]);

  const triggerNudge = useCallback(() => {
    setCharacterMood('nudge');
    setTimeout(() => setCharacterMood('idle'), 900);
  }, [setCharacterMood]);

  // Stop speech on unmount to prevent orphaned audio
  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  /** Speak text with a preset voice configuration, waits for completion */
  const speak = useCallback(
    (text: string, preset: keyof typeof VOICE_PRESETS = 'question'): Promise<void> => {
      const settings = VOICE_PRESETS[preset];
      return new Promise((resolve) => {
        try {
          speakText(text, {
            language: 'en',
            pitch: settings.pitch,
            rate: settings.rate,
            onDone: () => resolve(),
            onError: () => resolve(),
            onStopped: () => resolve(),
          });
        } catch (e) {
          console.warn('Speech error:', e);
          resolve();
        }
      });
    },
    []
  );

  /**
   * Speak text and wait for it to finish. The safety timeout is based on the
   * sentence's real length (a fixed 2s cut longer praise lines short when the
   * next question started), and only guards against callbacks that never fire.
   */
  const speakWithTimeout = useCallback(
    async (text: string, preset: keyof typeof VOICE_PRESETS, minTimeoutMs = 2000) => {
      const timeoutMs = Math.max(minTimeoutMs, estimateSpeechMs(text, VOICE_PRESETS[preset].rate) + 800);
      await Promise.race([
        speak(text, preset),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    },
    [speak]
  );

  /**
   * Stop any in-progress speech and pause briefly so iOS AVSpeechSynthesizer
   * fully releases the audio session before a new utterance is queued.
   */
  const stopAndPause = useCallback(async () => {
    Speech.stop();
    await new Promise<void>((r) => setTimeout(r, 150));
  }, []);

  /** Auto-speak a question with a small delay for component settling */
  const speakQuestion = useCallback(
    (text: string, delay = 500) => {
      let cancelled = false;
      const timeout = setTimeout(async () => {
        // Let the praise for the last answer finish instead of cutting it off
        await waitForSilence(4000);
        if (cancelled) return;
        Speech.stop();
        await new Promise<void>((r) => setTimeout(r, 150)); // let iOS finish stop
        if (!cancelled) speak(text, 'question');
      }, delay);
      // Only cancel this question's pending line; don't stop speech that is
      // already playing (moving to the next question used to cut off praise).
      // Leaving the game stops speech via the unmount effect below.
      return () => {
        cancelled = true;
        clearTimeout(timeout);
      };
    },
    [speak]
  );

  /** Play a bouncy success animation */
  const playSuccessAnimation = useCallback(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.15,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnim]);

  /** Play a gentle shake animation for wrong answers */
  const playErrorAnimation = useCallback(() => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.95, duration: 100, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1.05, duration: 100, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 0.95, duration: 100, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  }, [scaleAnim]);

  /** Fade content out, run callback, fade back in — smooth question transitions */
  const fadeToNextQuestion = useCallback(
    (callback: () => void) => {
      Animated.timing(contentOpacity, {
        toValue: 0,
        duration: 120,
        useNativeDriver: true,
      }).start(() => {
        callback();
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }).start();
      });
    },
    [contentOpacity]
  );

  /**
   * Reward first, words second: sound, haptic, sparkle and the character's
   * cheer fire the instant the child answers. Delayed reward weakens the
   * link between the action and the praise for young children.
   */
  const rewardNow = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void playCorrectSfx();
    playSuccessAnimation();
    triggerCelebrate();
  }, [playSuccessAnimation, triggerCelebrate]);

  const nudgeNow = useCallback(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    void playWrongSfx();
    playErrorAnimation();
    triggerNudge();
  }, [playErrorAnimation, triggerNudge]);

  /**
   * Handle a correct answer with celebration
   * @param label - What the child picked (spoken back: "Red! Yay!")
   * @param onCorrect - Callback after feedback completes
   * @param onAdvance - Callback to advance to next question
   */
  const handleCorrectAnswer = useCallback(
    async (label: string, onCorrect: () => void, onAdvance?: () => void) => {
      const started = Date.now();
      await stopAndPause(); // stop question speech + let iOS settle
      rewardNow();
      await speakWithTimeout(pickRandom(SUCCESS_MESSAGES)(formatLabel(label)), 'success');
      await enjoyTheMoment(started);
      setTimeout(() => {
        onCorrect();
        onAdvance?.();
      }, 250);
    },
    [stopAndPause, rewardNow, speakWithTimeout]
  );

  /**
   * Handle a wrong answer with gentle encouragement.
   * @param label - What the child picked
   * @param onWrong - Callback after feedback completes
   * @param retryPrompt - The question again. When given, the child hears the
   *   target right after their pick ("That's yellow. Find the BLUE color!"),
   *   so the correct word is the last thing they hear — not the wrong one.
   */
  const handleWrongAnswer = useCallback(
    async (label: string, onWrong: () => void, retryPrompt?: string) => {
      await stopAndPause(); // stop question speech + let iOS settle
      nudgeNow();
      const message = retryPrompt
        ? `That's ${label}. ${retryPrompt}`
        : `${formatLabel(label)}. ${pickRandom(GENERIC_ENCOURAGEMENT)}`;
      await speakWithTimeout(message, 'encouragement', retryPrompt ? 4000 : 2000);
      setTimeout(() => {
        onWrong();
      }, 200);
    },
    [stopAndPause, nudgeNow, speakWithTimeout]
  );

  /** Handle correct with generic (no label) message */
  const handleGenericCorrect = useCallback(
    async (onCorrect: () => void, onAdvance?: () => void) => {
      const started = Date.now();
      await stopAndPause();
      rewardNow();
      await speakWithTimeout(pickRandom(GENERIC_SUCCESS), 'success');
      await enjoyTheMoment(started);
      setTimeout(() => {
        onCorrect();
        onAdvance?.();
      }, 250);
    },
    [stopAndPause, rewardNow, speakWithTimeout]
  );

  /** Handle wrong with generic (no label) message */
  const handleGenericWrong = useCallback(
    async (onWrong: () => void) => {
      await stopAndPause();
      nudgeNow();
      await speakWithTimeout(pickRandom(GENERIC_ENCOURAGEMENT), 'encouragement');
      setTimeout(() => {
        onWrong();
      }, 200);
    },
    [stopAndPause, nudgeNow, speakWithTimeout]
  );

  /**
   * Speak an educational hint to help the child think about the answer.
   * Does NOT reveal which option is correct — just gives a learning clue.
   * Awaits full speech completion so the hint is never cut short.
   */
  const speakHint = useCallback(
    async (hint: string) => {
      await stopAndPause();       // stop prior speech + let iOS settle
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      // Await the actual speech promise (resolves on onDone/onStopped/onError).
      // Safety timeout of 10s only as a fallback if callbacks never fire.
      await Promise.race([
        speak(hint, 'encouragement'),
        new Promise<void>((r) => setTimeout(r, 10000)),
      ]);
    },
    [stopAndPause, speak]
  );

  return {
    scaleAnim,
    contentOpacity,
    speak,
    speakQuestion,
    fadeToNextQuestion,
    playSuccessAnimation,
    playErrorAnimation,
    handleCorrectAnswer,
    handleWrongAnswer,
    handleGenericCorrect,
    handleGenericWrong,
    speakHint,
    triggerCelebrate,
    triggerNudge,
  };
}
