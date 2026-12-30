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
import { newGrowth } from '@/lib/islandGrowth';
import { QuestEnd } from '@/components/rewards/QuestEnd';
import { rememberTouch } from '@/lib/touch';
import { awardTickets, type TicketAward } from '@/lib/tickets';
import { getIslandByActivityId, getIslandDisplayName } from '@/lib/islandMeta';
import { IslandArrival } from '@/components/world/IslandArrival';
import { STOP_LENGTH, markStopDone } from '@/lib/dailyPath';
import { unlockNextCity, type CityBlock } from '@/lib/camp';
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
import { DinosGame } from '@/components/games/DinosGame';
import { PlanetsGame } from '../src/components/games/PlanetsGame';
import { PixelsGame } from '../src/components/games/PixelsGame';
import { bodyById, stampPassport, type BodyId } from '@/lib/space';
import { dinoById, stampFossil } from '@/lib/dinos';
import { PERSISTENCE_MESSAGES, CELEBRATION_MESSAGES } from '@/lib/kaitenLines';
import { Art } from '@/components/art/StickerArt';
import { noticeStrength, recordAnswer } from '@/lib/weekly';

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
  // A picture puzzle is a few minutes of work: three pictures, two big ones at 9–10
  if (activity === 'pixels') return age === '9-10' ? 2 : 3;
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
  const { activityId, stop, trail, planet: planetParam, dino: dinoParam } = useLocalSearchParams<{ activityId: string; stop?: string; trail?: string; planet?: string; dino?: string }>();
  // Space: the place the rocket landed (its questions come first, and it gets a passport stamp)
  const planet = activityId === 'planets' ? (bodyById(planetParam)?.id as BodyId | undefined) : undefined;
  // Dinosaur Valley: the dinosaur just dug up (its questions first, and a bone stamp)
  const dino = activityId === 'dinos' ? dinoById(dinoParam)?.id : undefined;
  /** Explorer trips (space, the valley) are not islands: no growth, a short game */
  const explorer = activityId === 'planets' || activityId === 'dinos';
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
  // Coloring: the asked parts are done, and the child is finishing the picture
  // their own way. The quest ends when the game says the picture is done.
  const [finishingPicture, setFinishingPicture] = useState(false);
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
  /** Kaiten noticed a strength this week (said on the end screen); undefined while checking */
  const [noticed, setNoticed] = useState<string | null | undefined>(undefined);
  /** A town piece this quest unlocked: undefined while it's being worked out */
  const [newBuilding, setNewBuilding] = useState<CityBlock | null | undefined>(undefined);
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
  // ...and neither are picture puzzles: they are for careful thinking
  const isTimedMode = activityId !== 'writing' && activityId !== 'pixels' && (ageBand === '7-8' || ageBand === '9-10');
  const timerSeconds = ageBand === '9-10' ? TIMER_SECONDS_9_10 : TIMER_SECONDS_7_8;
  const fullLength = getRequiredCorrect(activityId ?? '', ageBand, boardLevel);
  // Trail stops and planet landings are short: three answers
  const requiredCorrect = (stopIndex !== null || explorer) && activityId !== 'memory' ? Math.min(fullLength, STOP_LENGTH) : fullLength;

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

  // Once per quest: the picture's own "done" can arrive after the back button already ended it
  const questCompleted = useRef(false);
  const completeQuest = useCallback(async () => {
    if (questCompleted.current) return;
    questCompleted.current = true;
    stopSpeaking();
    setFinishingPicture(false);
    await markCompletedToday();
    await incrementStreak();
    setSessionComplete(true);
  }, []);

  const handleCorrect = useCallback(async () => {
    const newCount = correctCountRef.current + 1;
    correctCountRef.current = newCount;
    if (activityId) void recordAnswer(activityId as ActivityId, true);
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
      if (activityId === 'colors') {
        setFinishingPicture(true);
        return;
      }
      await completeQuest();
    }
  }, [activityId, requiredCorrect, showCombo, completeQuest]);

  const handleWrong = useCallback(() => {
    comboRef.current = 0;
    // A wrong square in a picture puzzle isn't a wrong answer to a question
    if (activityId && activityId !== 'pixels') void recordAnswer(activityId as ActivityId, false);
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
    if (isLoading || sessionComplete || finishingPicture || !isTimedMode || timerExpired) return;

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
  }, [isLoading, sessionComplete, finishingPicture, isTimedMode, timerSeconds, timerExpired]);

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
    if (planet) void stampPassport(planet);
    if (dino) void stampFossil(dino);
    let cancelled = false;
    // A trail stop finished for the first time today unlocks a new town piece
    const unlock =
      stopIndex !== null
        ? markStopDone(stopIndex, trail === 'palm' ? 'palm' : 'home', activityId).then((r) => (r.newly ? unlockNextCity() : null))
        : Promise.resolve(null);
    unlock
      .catch(() => null)
      .then((b) => {
        if (!cancelled) setNewBuilding(b);
      });
    // One sticker per finished quest — opened by the child on the end screen
    awardSticker(activityId as ActivityId)
      .then((award) => {
        if (!cancelled) setStickerAward(award);
      })
      .catch((error) => console.warn('Sticker award error:', error));
    // Doing really well at this lately? Kaiten says so (now and then)
    noticeStrength(activityId as ActivityId, ageBand)
      .then((line) => {
        if (!cancelled) setNoticed(line);
      })
      .catch(() => {
        if (!cancelled) setNoticed(null);
      });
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
        <View style={{ marginBottom: 16 }}>
          <Art emoji={island?.emoji ?? '🎮'} size={64} />
        </View>
        <ActivityIndicator size="large" color={ink} />
        <Text style={[styles.loadingText, island && [styles.loadingTextOnColor, { color: ink }]]}>{activityId === 'planets' ? 'Flying to' : activityId === 'dinos' ? 'Walking to' : 'Sailing to'} {planet ? bodyById(planet)!.name : islandName || activityName || 'the island'}...</Text>
      </View>
    );
  }

  // ── Celebration screen ──

  if (sessionComplete) {
    const resetForReplay = async () => {
      stopSpeaking();
      setSessionComplete(false);
      questCompleted.current = false;
      correctCountRef.current = 0;
      comboRef.current = 0;
      setCorrectCount(0);
      setTotalAttempts(0);
      setWrongCount(0);
      setBestCombo(0);
      setElapsedSeconds(0);
      setTimerExpired(false);
      setStickerAward(null);
      setNoticed(undefined);
      setNewBuilding(undefined);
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
      <QuestEnd
        key={sessionRound}
        islandColor={island?.accentColor ?? '#22C55E'}
        noticed={noticed}
        ink={ink}
        sticker={stickerAward}
        building={newBuilding}
        tickets={ticketAward}
        grew={stickerAward && !explorer ? newGrowth(activityId as ActivityId, stickerAward.islandVisits) : null}
        islandName={islandName}
        backLabel={activityId === 'planets' ? '🚀 Back to the rocket' : activityId === 'dinos' ? '🦕 Back to the valley' : stopIndex !== null ? '👣 Back to the trail' : '🏕️ Back to camp'}
        onBack={() => {
          stopSpeaking();
          router.back();
        }}
        onAgain={() => void resetForReplay()}
      />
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
    /** Coloring: the whole picture is done (or the child said so) */
    onPictureDone: () => void completeQuest(),
  };

  const timeRemaining = Math.max(0, timerSeconds - elapsedSeconds);
  // Landscape tablets/unfolded phones are short: move the explorer into the
  // top bar so the game gets the vertical space.

  const GameComponent = {
    colors: ColoringGame,
    shapes: ShapesGame,
    numbers: NumbersGame,
    patterns: PatternsGame,
    memory: MemoryGame,
    sorting: SortingGame,
    logic: LogicGame,
    writing: WritingGame,
    planets: PlanetsGame,
    pixels: PixelsGame,
    dinos: DinosGame,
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
          // Coloring, every asked part done: leaving now still counts (the stop,
          // the sticker) rather than throwing the quest away
          onPress={() => (finishingPicture ? void completeQuest() : router.back())}
          style={[styles.backButton, { width: s(56), height: s(56), borderRadius: s(14) }]}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel="Go back"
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
        {/* Kaiten lives in the top bar, so the question and answers always fit
            on screen. Tap him to hear the question again. */}
        <View style={{ width: s(56), alignItems: 'center' }}>
          <ExplorerParty size="compact" baseSize={54} reactive />
        </View>
      </View>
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
      {activityId === 'planets' ? (
        <PlanetsGame {...gameProps} planet={planet} />
      ) : activityId === 'dinos' ? (
        <DinosGame {...gameProps} dino={dino} />
      ) : (
        <GameComponent {...gameProps} />
      )}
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
});
