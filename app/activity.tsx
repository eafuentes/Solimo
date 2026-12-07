import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Platform,
  ScrollView,
} from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityId, AgeBand } from '../src/types';
import {
  getAgeBand,
  getDifficultyLevel,
  setDifficultyLevel,
  markCompletedToday,
  incrementStreak,
  getNextSessionRound,
  getLocalBestResult,
  saveLocalGameResult,
  LocalBestResult,
} from '../src/lib/storage';
import { DifficultyManager, memoryPairCount } from '../src/lib/difficulty';
import { getActivityName } from '../src/lib/schedule';
import { ProgressStars } from '../src/components/ProgressStars';
import { ExplorerParty } from '@/components/characters/ExplorerParty';
import { CelebrationBurst } from '@/components/gameplay/CelebrationBurst';
import { celebrationTickAtom } from '@/atoms/characterMood';
import { useAtomValue } from 'jotai';
import { useLayout } from '@/lib/layout';
import { awardSticker, StickerAward } from '@/lib/stickers';
import { getDueReviews } from '@/lib/review';
import { newGrowth, nextGrowthIn } from '@/lib/islandGrowth';
import { StickerReveal } from '@/components/StickerReveal';
import { TicketReward } from '@/components/rewards/TicketReward';
import { rememberTouch } from '@/lib/touch';
import { awardTickets, type TicketAward } from '@/lib/tickets';
import { getIslandByActivityId, getIslandDisplayName } from '@/lib/islandMeta';
import { IslandArrival } from '@/components/world/IslandArrival';
import { STOP_LENGTH, markStopDone } from '@/lib/dailyPath';
import { GameSceneContext, SCENES } from '@/lib/gameScene';
import { IslandBackdrop } from '@/components/world/IslandBackdrop';
import { addIslandFlag } from '../src/lib/storage';
import { say, stopSpeaking } from '@/lib/speech';
import * as Haptics from 'expo-haptics';
import { ColoringGame } from '../src/components/games/ColoringGame';
import { ShapesGame } from '../src/components/games/ShapesGame';
import { NumbersGame } from '../src/components/games/NumbersGame';
import { PatternsGame } from '../src/components/games/PatternsGame';
import { MemoryGame } from '../src/components/games/MemoryGame';
import { SortingGame } from '../src/components/games/SortingGame';
import { LogicGame } from '../src/components/games/LogicGame';
import { WritingGame } from '../src/components/games/WritingGame';
import { PERSISTENCE_MESSAGES, CELEBRATION_MESSAGES } from '@/lib/kaitenLines';

/**
 * How many correct answers a game+age-band session requires.
 * Memory boards are finite (one correct per matched pair), so cap
 * the requirement at the number of pairs available.
 * All other games cycle questions via modulo, so 5 is always reachable.
 */
/**
 * Treasures per quest. Short enough to finish before attention runs out
 * (little ones: 3), ending on a high so they want another island, and
 * tickets reward trying a new one.
 */
const QUEST_LENGTH: Record<AgeBand, number> = { '3-4': 3, '5-6': 4, '7-8': 5, '9-10': 5 };

function getRequiredCorrect(activity: string, age: AgeBand, boardLevel: number): number {
  if (activity === 'memory') return memoryPairCount(age, boardLevel);
  // Tracing letters is slow work: fewer of them
  if (activity === 'writing') return Math.min(3, QUEST_LENGTH[age] ?? 4);
  return QUEST_LENGTH[age] ?? 5;
}

const TIMER_SECONDS_7_8 = 90;
const TIMER_SECONDS_9_10 = 75;

/**
 * Activity screen — the game session wrapper
 *
 * Responsibilities:
 * - Loads user age/difficulty preferences
 * - Shows progress stars (motivational feedback)
 * - Tracks correct/wrong answers with adaptive difficulty
 * - Shows celebration screen on completion
 * - Provides back navigation at all times
 */
export default function ActivityScreen() {
  const celebrationTick = useAtomValue(celebrationTickAtom);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const { activityId, stop } = useLocalSearchParams<{ activityId: string; stop?: string }>();
  // Played as a stop on today's trail (home screen): a short game, and the stop is ticked off
  const stopIndex = stop !== undefined && stop !== '' && !Number.isNaN(Number(stop)) ? Number(stop) : null;
  const [ageBand, setAgeBand] = useState<AgeBand>('3-4');
  const [difficulty, setDifficulty] = useState(1);
  // Level when the session started: fixes the Memory board size for the session
  const [boardLevel, setBoardLevel] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  // The landing animation plays once, when the child arrives from the map
  const [arriving, setArriving] = useState(true);
  const [difficultyManager, setDifficultyManager] = useState<DifficultyManager | null>(null);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [sessionRound, setSessionRound] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  // Speed challenge (ages 7+): finishing in time earns a bonus; running out never ends the quest
  const [timerExpired, setTimerExpired] = useState(false);
  const [bestResult, setBestResult] = useState<LocalBestResult | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [comboBanner, setComboBanner] = useState<{ count: number; key: number } | null>(null);
  const comboRef = useRef(0);
  const [stickerAward, setStickerAward] = useState<StickerAward | null>(null);
  const [ticketAward, setTicketAward] = useState<TicketAward | null>(null);
  // Spaced repetition: questions missed on earlier days, asked first
  const [reviews, setReviews] = useState<unknown[]>([]);
  const comboAnim = useRef(new Animated.Value(0)).current;

  // Celebration animations
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const confettiAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    async function load() {
      if (!activityId) return;
      const userAgeBand = await getAgeBand();
      setAgeBand(userAgeBand);
      const [userDifficulty, nextRound, storedBest, due] = await Promise.all([
        getDifficultyLevel(activityId, userAgeBand),
        getNextSessionRound(activityId, userAgeBand),
        getLocalBestResult(activityId, userAgeBand),
        getDueReviews(activityId as ActivityId, userAgeBand),
      ]);
      setReviews(due.map((r) => r.payload));
      setDifficulty(userDifficulty);
      setBoardLevel(userDifficulty);
      setDifficultyManager(new DifficultyManager(userDifficulty));
      setSessionRound(nextRound);
      setBestResult(storedBest);
      setElapsedSeconds(0);
      setTimerExpired(false);
      setIsLoading(false);
    }
    load();
  }, [activityId]);

  // Writing should never be timed — it contradicts fine motor development
  const isTimedMode = activityId !== 'writing' && (ageBand === '7-8' || ageBand === '9-10');
  const timerSeconds = ageBand === '9-10' ? TIMER_SECONDS_9_10 : TIMER_SECONDS_7_8;
  const fullLength = getRequiredCorrect(activityId ?? '', ageBand, boardLevel);
  const requiredCorrect = stopIndex !== null && activityId !== 'memory' ? Math.min(fullLength, STOP_LENGTH) : fullLength;

  const difficultyManagerRef = useRef<DifficultyManager | null>(null);
  difficultyManagerRef.current = difficultyManager;

  // Ref mirrors correctCount so handleCorrect never reads a stale closure value
  const correctCountRef = useRef(0);
  correctCountRef.current = correctCount;

  /** "3 in a row!" — a short burst of extra celebration for momentum */
  const showCombo = useCallback(
    (count: number) => {
      setComboBanner({ count, key: Date.now() });
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      comboAnim.setValue(0);
      Animated.sequence([
        Animated.spring(comboAnim, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
        Animated.delay(1100),
        Animated.timing(comboAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start(() => setComboBanner(null));
    },
    [comboAnim]
  );

  const handleCorrect = useCallback(async () => {
    const newCount = correctCountRef.current + 1;
    correctCountRef.current = newCount;
    setCorrectCount(newCount);
    setTotalAttempts((prev) => prev + 1);

    comboRef.current += 1;
    setBestCombo((b) => Math.max(b, comboRef.current));
    if (comboRef.current === 3 || comboRef.current === 5 || comboRef.current === 8) {
      showCombo(comboRef.current);
    }

    const dm = difficultyManagerRef.current;
    if (!dm) return;
    dm.recordCorrect();
    const newLevel = dm.getDifficultyAdjustment();
    if (newLevel) {
      setDifficulty(newLevel);
      if (activityId) void setDifficultyLevel(activityId, newLevel);
    }

    if (newCount >= requiredCorrect) {
      stopSpeaking();
      await markCompletedToday();
      await incrementStreak();
      setSessionComplete(true);
    }
  }, [activityId, requiredCorrect, showCombo]);

  const handleWrong = useCallback(() => {
    comboRef.current = 0;
    setWrongCount((w) => w + 1);
    setTotalAttempts((prev) => prev + 1);
    const dm = difficultyManagerRef.current;
    if (!dm) return;
    dm.recordWrong();
    const newLevel = dm.getDifficultyAdjustment();
    if (newLevel) {
      setDifficulty(newLevel);
      if (activityId) void setDifficultyLevel(activityId, newLevel);
    }
  }, [activityId]);

  // Stop speech when leaving
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Timer mode for older kids (age 7-8, 9-10)
  useEffect(() => {
    if (isLoading || sessionComplete || !isTimedMode || timerExpired) return;

    const interval = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;

        // Time running out is NOT a failure: the clock just stops and the
        // child keeps playing at their own pace. Only the speed bonus is missed.
        if (next >= timerSeconds) {
          clearInterval(interval);
          setTimerExpired(true);
          return timerSeconds;
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isLoading, sessionComplete, isTimedMode, timerSeconds, timerExpired]);

  // Persist local best result on session completion
  useEffect(() => {
    if (!sessionComplete || !activityId) return;

    const accuracy = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 100;
    const elapsed = isTimedMode ? Math.min(elapsedSeconds, timerSeconds) : null;

    void saveLocalGameResult(activityId, ageBand, accuracy, elapsed)
      .then((updated) => setBestResult(updated))
      .catch((error) => console.warn('Save local result error:', error));
  }, [
    sessionComplete,
    activityId,
    ageBand,
    correctCount,
    totalAttempts,
    elapsedSeconds,
    isTimedMode,
  ]);

  useEffect(() => {
    if (!sessionComplete || !activityId) return;
    void addIslandFlag(activityId as ActivityId);
    if (stopIndex !== null) void markStopDone(stopIndex);
    // One sticker per finished quest — opened by the child on the end screen
    let cancelled = false;
    awardSticker(activityId as ActivityId)
      .then((award) => {
        if (!cancelled) setStickerAward(award);
      })
      .catch((error) => console.warn('Sticker award error:', error));
    // Tickets toward a prize in the Explorer Shop
    awardTickets(activityId as ActivityId, { mistakes: wrongCount, bestCombo })
      .then((award) => {
        if (!cancelled) setTicketAward(award);
      })
      .catch((error) => console.warn('Ticket award error:', error));
    return () => {
      cancelled = true;
    };
  }, [sessionComplete, activityId]);

  // Celebration animations + speech
  useEffect(() => {
    if (!sessionComplete) return;

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(confettiAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    setTimeout(() => {
      const pool = wrongCount > 0 ? PERSISTENCE_MESSAGES : CELEBRATION_MESSAGES;
      const message = pool[Math.floor(Math.random() * pool.length)];
      void say(message, 'praise');
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionComplete]);

  const activityName = activityId ? getActivityName(activityId as ActivityId) : '';
  const islandName = activityId ? getIslandDisplayName(activityId as ActivityId) : '';
  const island = activityId ? getIslandByActivityId(activityId as ActivityId) : null;
  const ink = island && isLightColor(island.accentColor) ? '#1E293B' : '#FFFFFF';

  // ── Loading state ──

  if (isLoading) {
    return (
      // In the island's color, so the dive from the map flows straight into the landing
      <View
        style={[styles.loadingContainer, { paddingTop: insets.top }, island && { backgroundColor: island.accentColor }]}
      >
        <Text style={{ fontSize: 48, marginBottom: 16 }}>{island?.emoji ?? '🎮'}</Text>
        <ActivityIndicator size="large" color={ink} />
        <Text style={[styles.loadingText, island && [styles.loadingTextOnColor, { color: ink }]]}>Sailing to {islandName || activityName || 'the island'}...</Text>
      </View>
    );
  }

  // ── Celebration screen ──

  if (sessionComplete) {
    // Effort-based rewards (growth mindset): finishing always earns all three
    // stars; badges celebrate *how* the child played, never a score to lose.
    const beatClock = isTimedMode && !timerExpired;
    const badges: Array<{ emoji: string; label: string }> = [];
    if (wrongCount === 0) badges.push({ emoji: '🎯', label: 'Sharp eyes — no misses!' });
    else badges.push({ emoji: '💪', label: 'Never gave up' });
    if (bestCombo >= 3) badges.push({ emoji: '🔥', label: `${bestCombo} in a row` });
    if (beatClock) badges.push({ emoji: '⚡', label: 'Speedy explorer' });

    const resetForReplay = async () => {
      stopSpeaking();
      setSessionComplete(false);
      correctCountRef.current = 0;
      comboRef.current = 0;
      setCorrectCount(0);
      setTotalAttempts(0);
      setWrongCount(0);
      setBestCombo(0);
      setElapsedSeconds(0);
      setTimerExpired(false);
      setStickerAward(null);
      setTicketAward(null);
      scaleAnim.setValue(0);
      fadeAnim.setValue(0);
      confettiAnim.setValue(0);
      const [nextRound, due] = await Promise.all([
        getNextSessionRound(activityId, ageBand),
        getDueReviews(activityId as ActivityId, ageBand),
      ]);
      setReviews(due.map((r) => r.payload));
      setBoardLevel(difficulty);
      setSessionRound(nextRound);
    };

    return (
      <ScrollView
        style={[styles.completionScroll, { backgroundColor: '#F0FDF4' }]}
        contentContainerStyle={[
          styles.completionScrollContent,
          { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24 },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.completionContainer,
            { maxWidth: s(500), transform: [{ scale: scaleAnim }], opacity: fadeAnim },
          ]}
        >
          <Animated.View
            style={[
              styles.confettiRow,
              {
                opacity: confettiAnim,
                transform: [
                  { translateY: confettiAnim.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) },
                ],
              },
            ]}
          >
            <Text style={{ fontSize: s(40) }}>🎉</Text>
            <Text style={{ fontSize: s(40) }}>🚩</Text>
            <Text style={{ fontSize: s(40) }}>🎊</Text>
          </Animated.View>

          <Text style={[styles.completionTitle, { fontSize: s(38) }]}>Quest complete!</Text>
          <Text style={[styles.completionText, { fontSize: s(18) }]}>
            You found all {correctCount} treasures on {islandName}!
          </Text>

          <View style={styles.starRatingRow}>
            {[1, 2, 3].map((i) => (
              <Text key={i} style={{ fontSize: s(44) }}>⭐</Text>
            ))}
          </View>

          <View style={styles.badgeRow}>
            {badges.map((b) => (
              <View key={b.label} style={[styles.badge, { paddingVertical: s(8), paddingHorizontal: s(14) }]}>
                <Text style={{ fontSize: s(22) }}>{b.emoji}</Text>
                <Text style={[styles.badgeText, { fontSize: s(14) }]}>{b.label}</Text>
              </View>
            ))}
          </View>

          {bestResult && bestResult.plays > 1 && (
            <Text style={[styles.completionSubtext, { fontSize: s(14) }]}>
              🗺️ You've explored {islandName} {bestResult.plays} times!
            </Text>
          )}

          {ticketAward && (
            <View style={{ marginBottom: s(16), width: '100%' }}>
              <TicketReward
                key={sessionRound}
                award={ticketAward}
                onShop={() => {
                  stopSpeaking();
                  router.replace('/shop');
                }}
              />
            </View>
          )}

          <View style={{ marginBottom: s(16) }}>
            <StickerReveal key={sessionRound} award={stickerAward} islandName={islandName} />
          </View>

          {/* Island growth: celebrate a new stage, or show how close the next one is */}
          {stickerAward && (() => {
            const grew = newGrowth(activityId as ActivityId, stickerAward.islandVisits);
            const nextIn = nextGrowthIn(stickerAward.islandVisits);
            return grew ? (
              <View style={[styles.growthCard, { paddingVertical: s(10), paddingHorizontal: s(16) }]}>
                <Text style={{ fontSize: s(30) }}>{grew.emoji}</Text>
                <Text style={[styles.growthText, { fontSize: s(16) }]}>
                  {islandName} got {grew.name}!
                </Text>
              </View>
            ) : nextIn ? (
              <Text style={[styles.growthHint, { fontSize: s(14) }]}>
                🌱 {nextIn} more {nextIn === 1 ? 'visit' : 'visits'} until {islandName} grows!
              </Text>
            ) : null;
          })()}

          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.homeButton, { paddingVertical: s(16) }]}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={[styles.homeButtonText, { fontSize: s(20) }]}>
              {stopIndex !== null ? '👣 Back to the trail' : '🗺️ Back to the Map'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={resetForReplay}
            style={[styles.playAgainButton, { paddingVertical: s(14) }]}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={[styles.playAgainButtonText, { fontSize: s(18) }]}>🔄 Play Again</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    );
  }

  // ── Active game ──

  const gameProps = {
    ageBand,
    difficulty: difficulty as 1 | 2 | 3,
    sessionRound,
    onCorrect: handleCorrect,
    onWrong: handleWrong,
    reviews,
    /** How many treasures this quest needs (the coloring picture sizes itself to it) */
    questLength: requiredCorrect,
  };

  const timeRemaining = Math.max(0, timerSeconds - elapsedSeconds);
  // Landscape tablets/unfolded phones are short: move the explorer into the
  // top bar so the game gets the vertical space.
  // Tuck the explorers into the top bar when vertical space is tight (landscape
  // tablets, small phones like iPhone SE) so the answers stay on screen
  const compactParty = (layout.isLandscape && layout.sizeClass !== 'compact') || layout.height < 720;

  const GameComponent = {
    colors: ColoringGame,
    shapes: ShapesGame,
    numbers: NumbersGame,
    patterns: PatternsGame,
    memory: MemoryGame,
    sorting: SortingGame,
    logic: LogicGame,
    writing: WritingGame,
  }[activityId as string];

  if (!GameComponent) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top }]}>
        <Text style={{ fontSize: 48 }}>🚧</Text>
        <Text style={styles.loadingText}>Game coming soon!</Text>
      </View>
    );
  }

  const scene = SCENES[activityId as ActivityId] ?? null;

  return (
    <GameSceneContext.Provider value={scene}>
    <View
      style={[styles.gameContainer, { paddingTop: insets.top }]}
      // Note where each answer is tapped (never takes the touch): the treasure flies from there
      onStartShouldSetResponderCapture={(e) => {
        rememberTouch(e.nativeEvent.pageX, e.nativeEvent.pageY);
        return false;
      }}
    >
      {/* The island itself, behind everything */}
      {scene && <IslandBackdrop scene={scene} width={layout.width} height={layout.height} />}
      {/* Top bar: back + progress (+ explorer on landscape tablets) */}
      <View
        style={[
          styles.topBar,
          {
            paddingLeft: Math.max(16, insets.left),
            paddingRight: Math.max(16, insets.right),
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backButton, { width: s(48), height: s(48), borderRadius: s(14) }]}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Back to the map"
        >
          <Text style={[styles.backArrow, { fontSize: s(22) }]}>←</Text>
        </TouchableOpacity>
        <View style={styles.centerStatus}>
          <ProgressStars current={correctCount} total={requiredCorrect} />
          {isTimedMode && (
            <View
              style={[
                styles.timerBadge,
                // Calm colors only — no red countdown pressure
                timerExpired || timeRemaining > 30 ? styles.timerNormal : styles.timerWarning,
              ]}
            >
              <Text style={[styles.timerText, { fontSize: s(14) }]}>
                {timerExpired ? '🐢 No rush!' : `⚡ ${timeRemaining}s`}
              </Text>
            </View>
          )}
        </View>
        {compactParty ? (
          <View style={{ width: s(48), alignItems: 'center' }}>
            <ExplorerParty size="compact" baseSize={44} reactive />
          </View>
        ) : (
          <View style={{ width: s(48) }} />
        )}
      </View>
      {!compactParty && (
        <View style={styles.partyBar}>
          <ExplorerParty size="compact" baseSize={72} speechLine={`Quest: ${islandName}`} reactive />
        </View>
      )}
      {/* Zero-height anchor so the burst sits just below the bar, not under the notch */}
      <View style={styles.burstAnchor} pointerEvents="none">
        <CelebrationBurst trigger={celebrationTick} />
        {comboBanner && (
          <Animated.View
            key={comboBanner.key}
            style={[
              styles.comboBanner,
              {
                paddingVertical: s(10),
                paddingHorizontal: s(22),
                opacity: comboAnim,
                transform: [
                  { scale: comboAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
                  { rotate: '-4deg' },
                ],
              },
            ]}
          >
            <Text style={[styles.comboText, { fontSize: s(24) }]}>🔥 {comboBanner.count} in a row!</Text>
          </Animated.View>
        )}
      </View>
      <GameComponent {...gameProps} />
      {arriving && island && (
        <IslandArrival color={island.accentColor} emoji={island.emoji} onDone={() => setArriving(false)} />
      )}
    </View>
    </GameSceneContext.Provider>
  );
}

/** Dark text on bright island colors (the yellow bridge), white on the rest */
function isLightColor(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: '#888',
    marginTop: 12,
  },
  loadingTextOnColor: {
    fontWeight: '800',
  },
  gameContainer: {
    flex: 1,
    backgroundColor: '#DBEAFE',
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    // The explorers' hearts and stars fall out of the bar over the game
    zIndex: 30,
    elevation: 30,
  },
  centerStatus: {
    alignItems: 'center',
    gap: 6,
  },
  timerBadge: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  timerNormal: {
    backgroundColor: '#DCFCE7',
  },
  timerWarning: {
    backgroundColor: '#FFF3CD',
  },
  timerText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#7A4E00',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#4D96FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    // A chunky game button: a solid darker edge underneath
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  backArrow: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  burstAnchor: {
    height: 0,
    zIndex: 20,
    alignItems: 'center',
  },
  comboBanner: {
    position: 'absolute',
    top: 60,
    backgroundColor: '#F97316',
    borderRadius: 999,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 12,
  },
  comboText: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  growthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#DCFCE7',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#86EFAC',
    marginBottom: 20,
  },
  growthText: { fontWeight: '900', color: '#166534' },
  growthHint: { fontWeight: '700', color: '#15803D', marginBottom: 20, textAlign: 'center' },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 20,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  badgeText: {
    fontWeight: '800',
    color: '#166534',
  },
  partyBar: {
    alignItems: 'center',
    paddingBottom: 4,
    zIndex: 25,
  },
  completionScroll: {
    flex: 1,
  },
  completionScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  completionContainer: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 500,
  },
  confettiRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  completionTitle: {
    textAlign: 'center',
    fontSize: 48,
    fontWeight: '900',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  starRatingRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  completionText: {
    fontSize: 18,
    color: '#444',
    textAlign: 'center',
    marginBottom: 8,
  },
  completionSubtext: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  homeButton: {
    backgroundColor: '#FFD93D',
    paddingVertical: 18,
    paddingHorizontal: 40,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 12,
  },
  homeButtonText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1a1a1a',
    textAlign: 'center',
  },
  playAgainButton: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 36,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#E5E7EB',
  },
  playAgainButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#666',
    textAlign: 'center',
  },
});
