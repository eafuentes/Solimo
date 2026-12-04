import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  AppState,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  isCompletedToday,
  getAgeBand,
  setAgeBand,
  isVoiceEnabled,
  getWeekExploredDays,
  isOnboardingDone,
  getIslandFlags,
} from '../src/lib/storage';
import { getTodaysActivityId, getActivityName } from '../src/lib/schedule';
import { ParentCornerModal } from '../src/components/ParentCornerModal';
import { ParentGate } from '../src/components/ParentGate';
import { AgeBand, ActivityId } from '../src/types';
import { VoiceButton } from '../src/components/VoiceButton';
import { ExplorerMap } from '@/components/world/ExplorerMap';
import { TicketJar } from '@/components/rewards/TicketJar';
import { getTickets, type TicketState } from '@/lib/tickets';
import { currentGoal } from '@/lib/prizes';
import { ExplorerParty } from '@/components/characters/ExplorerParty';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { useLayout } from '@/lib/layout';
import { countOwned, getStickerCollection, STICKERS } from '@/lib/stickers';
import { allIslandVisits } from '@/lib/islandGrowth';
import { say, stopSpeaking } from '@/lib/speech';

/** Time-appropriate greeting — familiar routines matter for 3–8 year olds */
function getTimeGreeting(): { text: string; emoji: string } {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'Good morning', emoji: '🌅' };
  if (hour < 17) return { text: 'Good afternoon', emoji: '☀️' };
  return { text: 'Good evening', emoji: '🌙' };
}

/** Activity-specific hints so kids know what to expect before starting */
function getActivityHint(id: string): string {
  const hints: Record<string, string> = {
    colors: 'Discover beautiful colors! 🎨',
    shapes: 'Find and learn about shapes! 🔷',
    numbers: 'Count, add, and have fun! 🔢',
    patterns: 'Spot the pattern and guess! 🧩',
    memory: 'Match pairs and train your brain! 🧠',
    sorting: 'Group things that belong together! 📦',
    logic: 'Think and solve fun puzzles! 💡',
    writing: 'Trace letters and numbers with your finger! ✏️',
  };
  return hints[id] || 'Short, fun, and easy to finish!';
}

const ENCOURAGING_MESSAGES = [
  "You're doing great! Ready to learn?",
  "Let's have some fun learning today!",
  'One bright quest, plenty of fun!',
  'Ready for an adventure?',
  "Let's make learning magical!",
  "Today's going to be awesome!",
  'Every day is a new adventure!',
];

/**
 * Home — the explorer's map and today's quest.
 *
 * Phones (and folded foldables): one column — greeting, map, quest card.
 * iPad / unfolded foldables in landscape: map on the left, quest panel on
 * the right, so nothing important needs scrolling.
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;

  const [completed, setCompleted] = useState(false);
  const [activityId, setActivityId] = useState<ActivityId | ''>('');
  const [activityName, setActivityName] = useState('');
  const [gateVisible, setGateVisible] = useState(false);
  const [parentCornerVisible, setParentCornerVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentAgeBand, setCurrentAgeBand] = useState<AgeBand>('3-4');
  const [showAgeSelector, setShowAgeSelector] = useState(false);
  const [voiceEnabled, setVoiceEnabledState] = useState(true);
  const [weekDays, setWeekDays] = useState<boolean[]>([]);
  const [stickerCount, setStickerCount] = useState(0);
  const [visits, setVisits] = useState<Partial<Record<ActivityId, number>>>({});
  const [flaggedIslands, setFlaggedIslands] = useState<ActivityId[]>([]);
  const [twoColHeight, setTwoColHeight] = useState(0);
  const [tickets, setTickets] = useState<TicketState | null>(null);
  const hasWelcomedRef = useRef(false);
  const fadeInAnim = useRef(new Animated.Value(0)).current;

  // ── Data Loading ──────────────────────────────────────────────

  const loadHome = useCallback(
    async (showLoading: boolean) => {
      if (showLoading) setIsLoading(true);

      // First-time users go to onboarding
      const onboarded = await isOnboardingDone();
      if (!onboarded) {
        router.replace('/onboarding');
        return;
      }

      const today = getTodaysActivityId();
      setActivityId(today);
      setActivityName(getActivityName(today));

      const [completedToday, userAgeBand, voice, flags, week, stickers, ticketState] = await Promise.all([
        isCompletedToday(),
        getAgeBand(),
        isVoiceEnabled(),
        getIslandFlags(),
        getWeekExploredDays(),
        getStickerCollection(),
        getTickets(),
      ]);
      setTickets(ticketState);
      setCompleted(completedToday);
      setCurrentAgeBand(userAgeBand);
      setVoiceEnabledState(voice);
      setFlaggedIslands(flags);
      setWeekDays(week);
      setStickerCount(countOwned(stickers));
      setVisits(allIslandVisits(stickers));

      if (showLoading) setIsLoading(false);
    },
    [router]
  );

  useEffect(() => {
    loadHome(true);
  }, [loadHome]);

  useFocusEffect(
    useCallback(() => {
      loadHome(false);
      return () => {
        stopSpeaking();
      };
    }, [loadHome])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') loadHome(false);
    });
    return () => sub.remove();
  }, [loadHome]);

  useEffect(() => {
    if (!isLoading) {
      Animated.timing(fadeInAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }
  }, [isLoading, fadeInAnim]);

  // ── Voice Welcome ─────────────────────────────────────────────

  useEffect(() => {
    if (isLoading || !voiceEnabled || hasWelcomedRef.current || !activityName) return;
    hasWelcomedRef.current = true;
    const { text: greeting } = getTimeGreeting();
    void say(`${greeting}! Today's island is ${activityName}. Tap the glowing island to play!`, 'chat');
  }, [isLoading, voiceEnabled, activityName]);

  // ── Handlers ──────────────────────────────────────────────────

  const todaysIsland = activityId ? getIslandByActivityId(activityId) : null;

  const openActivity = (id: string) => {
    stopSpeaking();
    router.push({ pathname: '/activity', params: { activityId: id } });
  };

  const openPlayground = () => {
    stopSpeaking();
    router.push('/playground');
  };

  /** One encouraging message per day's activity — stable across re-renders */
  const encouragingMessage = useMemo(
    () => ENCOURAGING_MESSAGES[Math.floor(Math.random() * ENCOURAGING_MESSAGES.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activityId]
  );

  const handleAgeBandChange = async (band: AgeBand) => {
    setCurrentAgeBand(band);
    await setAgeBand(band);
    setShowAgeSelector(false);
  };

  // ── Render ────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={{ fontSize: s(48), marginBottom: 16 }}>✨</Text>
        <ActivityIndicator size="large" color="#FFD93D" />
        <Text style={[styles.loadingText, { fontSize: s(18) }]}>Getting ready...</Text>
      </View>
    );
  }

  const greeting = getTimeGreeting();
  const partyLine = todaysIsland
    ? completed
      ? 'We planted our flag! Pick any island to keep exploring.'
      : `Let's explore ${todaysIsland.islandName} today!`
    : undefined;

  // ── Pieces shared by both layouts ──

  const greetingBlock = (
    <View style={styles.greetingBlock}>
      <Text style={[styles.heroTitle, { fontSize: s(32) }]}>
        {greeting.emoji} {greeting.text}!
      </Text>
      <Text style={[styles.heroSubtitle, { fontSize: s(15) }]}>{encouragingMessage}</Text>
    </View>
  );

  const map = (maxHeight?: number) =>
    activityId ? (
      <ExplorerMap
        todaysActivityId={activityId}
        completedToday={completed}
        flaggedIslands={flaggedIslands}
        onIslandPress={openActivity}
        maxHeight={maxHeight}
        visits={visits}
        prizes={tickets?.owned}
      />
    ) : null;

  const questCard = todaysIsland && (
    <View style={[styles.questCard, { borderRadius: s(24), padding: s(18) }]}>
      <Text style={[styles.questLabel, { fontSize: s(12) }]}>
        {completed ? '✅ QUEST COMPLETE' : "TODAY'S QUEST"}
      </Text>
      <Text style={[styles.questName, { fontSize: s(24) }]}>
        {todaysIsland.emoji} {todaysIsland.islandName}
      </Text>
      <Text style={[styles.questHint, { fontSize: s(14) }]}>{getActivityHint(activityId)}</Text>
      {!completed && (
        <Text style={[styles.questReward, { fontSize: s(13) }]}>🎁 Win a sticker and 🎟️ tickets!</Text>
      )}

      <View style={styles.questActions}>
        <TouchableOpacity
          onPress={() => openActivity(activityId)}
          style={[
            styles.playButton,
            completed && styles.playButtonDone,
            { paddingVertical: s(14), paddingHorizontal: s(28), borderRadius: s(28) },
          ]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={completed ? 'Play today’s quest again' : 'Play today’s quest'}
        >
          <Text style={[styles.playButtonText, { fontSize: s(20) }]}>
            {completed ? '🔄 Play again' : '▶ Play'}
          </Text>
        </TouchableOpacity>
        <VoiceButton text={`Today's quest is ${todaysIsland.islandName}. ${todaysIsland.questHint}`} />
      </View>
    </View>
  );

  // ── This week's campfires: one per day explored, Monday → Sunday ──
  const exploredCount = weekDays.filter(Boolean).length;
  const todayIndex = (new Date().getDay() + 6) % 7;
  const weekRow = weekDays.length === 7 && (
    <View
      style={[styles.weekCard, { paddingVertical: s(10), paddingHorizontal: s(14), borderRadius: s(20) }]}
      accessibilityLabel={`${exploredCount} days explored this week`}
    >
      <View style={styles.weekDays}>
        {weekDays.map((done, i) => (
          <View key={i} style={styles.weekDay}>
            <View
              style={[
                styles.weekDot,
                { width: s(34), height: s(34), borderRadius: s(17) },
                done && styles.weekDotDone,
                i === todayIndex && styles.weekDotToday,
              ]}
            >
              <Text style={{ fontSize: s(done ? 18 : 12) }}>{done ? '🔥' : i > todayIndex ? '·' : ''}</Text>
            </View>
            <Text style={[styles.weekLetter, { fontSize: s(11) }, i === todayIndex && styles.weekLetterToday]}>
              {'MTWTFSS'[i]}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[styles.weekLabel, { fontSize: s(13) }]}>
        {exploredCount === 0
          ? 'Light your first campfire this week!'
          : `${exploredCount} campfire${exploredCount === 1 ? '' : 's'} this week`}
      </Text>
    </View>
  );

  // Right under today's quest: the goal they're playing toward
  const ticketJar = tickets && (
    <TicketJar
      balance={tickets.balance}
      goal={currentGoal(tickets)}
      onPress={() => {
        stopSpeaking();
        router.push('/shop');
      }}
    />
  );

  const secondaryActions = (
    <View style={styles.secondaryActions}>
      <TouchableOpacity
        onPress={() => {
          stopSpeaking();
          router.push('/studio');
        }}
        style={[styles.studioButton, { paddingVertical: s(14), borderRadius: s(24) }]}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Coloring studio"
      >
        <Text style={[styles.freePlayText, { fontSize: s(18) }]}>🖍️ Coloring studio</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => {
          stopSpeaking();
          router.push('/stickers');
        }}
        style={[styles.stickerButton, { paddingVertical: s(14), borderRadius: s(24) }]}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Sticker book, ${stickerCount} of ${STICKERS.length} found`}
      >
        <Text style={[styles.freePlayText, { fontSize: s(18) }]}>
          📒 Sticker book  {stickerCount}/{STICKERS.length}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={openPlayground}
        style={[styles.freePlayButton, { paddingVertical: s(14), borderRadius: s(24) }]}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <Text style={[styles.freePlayText, { fontSize: s(18) }]}>🧭 Visit any island</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setShowAgeSelector(true)}
        style={[styles.ageSelectorButton, { paddingVertical: s(10), borderRadius: s(20) }]}
        activeOpacity={0.7}
        accessibilityRole="button"
      >
        <Text style={[styles.ageSelectorButtonText, { fontSize: s(15) }]}>
          👧 I'm {currentAgeBand} years old
        </Text>
      </TouchableOpacity>
    </View>
  );

  const settingsButton = (
    <TouchableOpacity
      onPress={() => setGateVisible(true)}
      style={[styles.settingsButton, { width: s(48), height: s(48), borderRadius: s(24) }]}
      activeOpacity={0.6}
      accessibilityLabel="Parent settings"
      accessibilityRole="button"
    >
      <Text style={{ fontSize: s(24) }}>⚙️</Text>
    </TouchableOpacity>
  );

  const sidePadding = {
    paddingLeft: Math.max(layout.gutter, insets.left),
    paddingRight: Math.max(layout.gutter, insets.right),
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Animated.View style={{ flex: 1, opacity: fadeInAnim }}>
        {layout.twoColumn ? (
          // ── iPad / unfolded: map left, quest panel right ──
          <View style={[styles.twoCol, sidePadding, { paddingBottom: insets.bottom + 16 }]}>
            <View
              style={styles.mapColumn}
              onLayout={(e) => setTwoColHeight(Math.round(e.nativeEvent.layout.height))}
            >
              {twoColHeight > 0 && map(twoColHeight - 16)}
            </View>
            <ScrollView
              style={styles.panelColumn}
              contentContainerStyle={styles.panelContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.panelTopRow}>{settingsButton}</View>
              {greetingBlock}
              <ExplorerParty size="hero" baseSize={120} speechLine={partyLine} />
              {questCard}
              {ticketJar}
              {weekRow}
              {secondaryActions}
            </ScrollView>
          </View>
        ) : (
          // ── Phones / folded / iPad portrait: one centered column ──
          <ScrollView
            contentContainerStyle={[
              styles.oneColContent,
              sidePadding,
              { paddingBottom: insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.oneColInner, { maxWidth: layout.contentMaxWidth }]}>
              <View style={styles.topRow}>{settingsButton}</View>
              {greetingBlock}
              <ExplorerParty size="compact" speechLine={partyLine} />
              {map()}
              {questCard}
              {ticketJar}
              {weekRow}
              {secondaryActions}
            </View>
          </ScrollView>
        )}
      </Animated.View>

      {/* Age selector */}
      {showAgeSelector && (
        <TouchableOpacity
          style={styles.ageModalOverlay}
          activeOpacity={1}
          onPress={() => setShowAgeSelector(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={styles.ageModalTouch}
          >
            <View style={[styles.ageModalContent, { maxWidth: s(420), padding: s(28) }]}>
              <Text style={[styles.ageModalTitle, { fontSize: s(30) }]}>How old are you?</Text>
              <ScrollView contentContainerStyle={styles.ageOptionsContainer}>
                {(['3-4', '5-6', '7-8', '9-10'] as AgeBand[]).map((band) => (
                  <TouchableOpacity
                    key={band}
                    onPress={() => handleAgeBandChange(band)}
                    style={[
                      styles.ageOption,
                      { paddingVertical: s(16) },
                      currentAgeBand === band ? styles.ageOptionActive : styles.ageOptionInactive,
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.ageOptionText, { fontSize: s(22) }]}>{band} years</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      <ParentGate
        visible={gateVisible}
        onCancel={() => setGateVisible(false)}
        onPass={() => {
          setGateVisible(false);
          setParentCornerVisible(true);
        }}
      />

      <ParentCornerModal
        visible={parentCornerVisible}
        onClose={() => {
          setParentCornerVisible(false);
          loadHome(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF9E6' },
  center: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#888', marginTop: 12 },

  // One column
  oneColContent: { alignItems: 'center', paddingTop: 8 },
  oneColInner: { width: '100%', alignItems: 'center', gap: 14 },
  topRow: { width: '100%', flexDirection: 'row', justifyContent: 'flex-end' },

  // Two columns
  twoCol: { flex: 1, flexDirection: 'row', gap: 28, paddingTop: 16 },
  mapColumn: { flex: 1.35, justifyContent: 'center' },
  panelColumn: { flex: 1 },
  panelContent: { alignItems: 'center', gap: 16, paddingBottom: 16 },
  panelTopRow: { width: '100%', flexDirection: 'row', justifyContent: 'flex-end' },

  settingsButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingBlock: { alignItems: 'center' },
  heroTitle: { fontWeight: '900', color: '#1a1a1a', textAlign: 'center', marginBottom: 4 },
  heroSubtitle: { color: '#666', textAlign: 'center' },

  questCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E0F2FE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  questLabel: { fontWeight: '800', color: '#0284C7', letterSpacing: 0.8 },
  questName: { fontWeight: '900', color: '#1a1a1a', marginTop: 6, textAlign: 'center' },
  questHint: { color: '#666', marginTop: 6, textAlign: 'center' },
  questReward: { color: '#7C3AED', fontWeight: '800', marginTop: 6 },
  questActions: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playButton: {
    backgroundColor: '#FFD93D',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  playButtonDone: { backgroundColor: '#E0F2FE', shadowOpacity: 0 },
  playButtonText: { fontWeight: '900', color: '#1a1a1a', textAlign: 'center' },

  weekCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFF4CC',
    alignItems: 'center',
    gap: 8,
  },
  weekDays: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  weekDay: { alignItems: 'center', gap: 4 },
  weekDot: {
    backgroundColor: 'rgba(146, 64, 14, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  weekDotDone: { backgroundColor: '#FED7AA' },
  weekDotToday: { borderColor: '#F59E0B' },
  weekLetter: { fontWeight: '800', color: '#B45309' },
  weekLetterToday: { color: '#92400E', textDecorationLine: 'underline' },
  weekLabel: { fontWeight: '800', color: '#92400E' },

  secondaryActions: { width: '100%', alignItems: 'center', gap: 12 },
  freePlayButton: {
    backgroundColor: '#3B82F6',
    width: '100%',
    maxWidth: 420,
  },
  studioButton: {
    backgroundColor: '#EC4899',
    width: '100%',
    maxWidth: 420,
  },
  stickerButton: {
    backgroundColor: '#8B5CF6',
    width: '100%',
    maxWidth: 420,
  },
  freePlayText: { color: '#fff', fontWeight: '800', textAlign: 'center' },
  ageSelectorButton: {
    paddingHorizontal: 20,
    backgroundColor: '#E0F2FE',
    borderWidth: 2,
    borderColor: '#0284C7',
  },
  ageSelectorButtonText: { fontWeight: '700', color: '#0284C7', textAlign: 'center' },

  ageModalOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  ageModalTouch: { width: '100%', alignItems: 'center' },
  ageModalContent: {
    backgroundColor: 'white',
    borderRadius: 32,
    width: '100%',
    maxHeight: '80%',
  },
  ageModalTitle: { fontWeight: '900', color: '#1a1a1a', marginBottom: 20, textAlign: 'center' },
  ageOptionsContainer: { gap: 12, paddingBottom: 8 },
  ageOption: {
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ageOptionActive: { backgroundColor: '#FFD93D', borderColor: '#F59E0B' },
  ageOptionInactive: { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' },
  ageOptionText: { fontWeight: '800', color: '#1a1a1a' },
});
