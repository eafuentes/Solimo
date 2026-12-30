import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Modal,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Animated,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';
import { Text } from '@/components/Text';
import { hasNiceVoice } from '@/lib/speech';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AgeBand } from '../types';
import {
  getAgeBand,
  setAgeBand,
  isSoundEnabled,
  setSoundEnabled,
  isVoiceEnabled,
  setVoiceEnabled,
  resetProgress,
  clearTodaysCompletion,
} from '../lib/storage';
import { useLayout } from '@/lib/layout';
import { getPracticeItems, ReviewItem } from '@/lib/review';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { useRouter } from 'expo-router';
import { RECORDABLE_GROUPS } from '@/lib/kaitenLines';
import { hasRecording, useVoiceLinesVersion } from '@/lib/voiceLines';
import { testerFillPieces, testerFinishThrough, testerOpenTown } from '@/lib/camp';
import { addBonusTickets } from '@/lib/tickets';
import { getWeekSummary, skillName, type WeekSummary } from '@/lib/weekly';
import type { ActivityId } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Art } from '@/components/art/StickerArt';
import Svg, { Path } from 'react-native-svg';

/**
 * Tester tools are for the developer only: after 5 taps on the title they ask
 * for a code (only its hash is here). A device that got it right once
 * remembers, so next time the 5 taps are enough.
 */
const TESTER_KEY = 'solimo_testerDevice';
const TESTER_HASH = '54a2a4cb';
const hashCode = (text: string) => {
  let h = 0x811c9dc5;
  for (const c of text) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
};

const RECORDABLE = RECORDABLE_GROUPS.flatMap((g) => g.lines);

interface ParentCornerModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Parent Corner — settings for grown-ups.
 * Only reachable through <ParentGate>. Destructive actions ask to confirm.
 */
export const ParentCornerModal: React.FC<ParentCornerModalProps> = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const { s, height } = useLayout();
  const slideAnim = useRef(new Animated.Value(1)).current;
  const [ageBand, setAgeBandLocal] = useState<AgeBand>('3-4');
  const [soundEnabled, setSoundEnabledLocal] = useState(true);
  const [voiceEnabled, setVoiceEnabledLocal] = useState(true);
  const [practice, setPractice] = useState<ReviewItem[]>([]);
  const [week, setWeek] = useState<WeekSummary | null>(null);
  const router = useRouter();
  useVoiceLinesVersion();
  const recorded = RECORDABLE.filter(hasRecording).length;
  // Tester tools: hidden until the title is tapped 5 times
  const [titleTaps, setTitleTaps] = useState(0);
  const [testerNote, setTesterNote] = useState('');
  const [tester, setTester] = useState(false);
  const tapTitle = async () => {
    const taps = titleTaps + 1;
    setTitleTaps(taps);
    if (taps !== 5) return;
    if ((await AsyncStorage.getItem(TESTER_KEY)) === TESTER_HASH) {
      setTester(true);
      return;
    }
    Alert.prompt(
      'Tester code',
      undefined,
      async (code) => {
        if (hashCode((code ?? '').trim().toLowerCase()) !== TESTER_HASH) return;
        await AsyncStorage.setItem(TESTER_KEY, TESTER_HASH);
        setTester(true);
      },
      'secure-text'
    );
  };
  const testerAction = (note: string, run: () => Promise<unknown>) => async () => {
    await run();
    setTesterNote(`Done: ${note}`);
  };

  useEffect(() => {
    if (visible) {
      setTitleTaps(0);
      setTester(false);
      setTesterNote('');
      Promise.all([getAgeBand(), isSoundEnabled(), isVoiceEnabled()]).then(([age, sound, voice]) => {
        setAgeBandLocal(age);
        setSoundEnabledLocal(sound);
        setVoiceEnabledLocal(voice);
      });
      getPracticeItems().then(setPractice);
      getWeekSummary().then(setWeek);
    }
    Animated.timing(slideAnim, {
      toValue: visible ? 0 : 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [visible, slideAnim]);

  const handleAgeBandChange = async (band: AgeBand) => {
    setAgeBandLocal(band);
    await setAgeBand(band);
  };

  const handleSoundChange = async (enabled: boolean) => {
    setSoundEnabledLocal(enabled);
    await setSoundEnabled(enabled);
  };

  const handleVoiceChange = async (enabled: boolean) => {
    setVoiceEnabledLocal(enabled);
    await setVoiceEnabled(enabled);
  };

  const handleResetToday = async () => {
    await clearTodaysCompletion();
    onClose();
  };

  const handleResetAll = () => {
    Alert.alert(
      'Reset all progress?',
      'This clears flags, stickers, campfires, difficulty and best scores. Settings are kept. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetProgress();
            onClose();
          },
        },
      ]
    );
  };

  const ages: AgeBand[] = ['3-4', '5-6', '7-8', '9-10'];
  const label = [styles.label, { fontSize: s(15) }];
  const hint = [styles.hint, { fontSize: s(13), lineHeight: s(19) }];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: height - insets.top - insets.bottom - 32,
              transform: [{ translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }) }],
            },
          ]}
        >
          <ScrollView contentContainerStyle={{ padding: s(24), gap: s(24) }} bounces={false}>
            <Text
              style={[styles.title, { fontSize: s(26) }]}
              onPress={() => void tapTitle()}
              suppressHighlighting
              accessibilityRole="header"
            >
              Parent Corner
            </Text>

            {tester && (
              <View style={[styles.testerBox, { padding: s(16), gap: s(8) }]}>
                <View style={{ gap: 4, marginBottom: 4 }}>
                  <Text style={label}>Tester tools</Text>
                  <Text style={hint}>Shortcuts for trying things out. Close this to see the changes on the meadow</Text>
                </View>
                {[
                  { label: 'Fill backpack with build pieces', note: 'Backpack filled for the current build', run: testerFillPieces },
                  { label: 'Finish the treehouse', note: 'Treehouse finished, rocket site is next', run: () => testerFinishThrough('treehouse') },
                  { label: 'Finish the rocket (tap it to fly)', note: 'Rocket finished, tap it on the meadow', run: () => testerFinishThrough('rocket') },
                  { label: 'Finish every build', note: 'All builds finished', run: () => testerFinishThrough('castle') },
                  { label: 'Unlock all town pieces', note: 'Town pieces unlocked', run: testerOpenTown },
                  { label: 'Add 100 tickets', note: '100 tickets added', run: () => addBonusTickets(100) },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.label}
                    onPress={testerAction(t.note, t.run)}
                    style={[styles.testerButton, { minHeight: s(44), paddingHorizontal: s(16) }]}
                    activeOpacity={0.6}
                  >
                    <Text style={[styles.testerText, { fontSize: s(15) }]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
                {[
                  { label: 'Go to space now', path: '/space' as const },
                  { label: 'Go to Dinosaur Valley now', path: '/dinos' as const },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.path}
                    onPress={() => {
                      onClose();
                      router.push(t.path);
                    }}
                    style={[styles.testerButton, { minHeight: s(44), paddingHorizontal: s(16) }]}
                    activeOpacity={0.6}
                  >
                    <Text style={[styles.testerText, { fontSize: s(15) }]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
                {!!testerNote && <Text style={[hint, { color: TEAL_INK }]}>{testerNote}</Text>}
              </View>
            )}

            {week && <WeekNote week={week} ageBand={ageBand} s={s} />}

            {/* Age: one segmented row */}
            <View style={{ gap: s(8) }}>
              <Text style={label}>Child’s age</Text>
              <View style={[styles.segments, { padding: 4, borderRadius: s(12) }]} accessibilityRole="radiogroup">
                {ages.map((band) => {
                  const on = ageBand === band;
                  return (
                    <TouchableOpacity
                      key={band}
                      onPress={() => handleAgeBandChange(band)}
                      style={[styles.segment, { height: s(44), borderRadius: s(12) - 4 }, on && styles.segmentOn]}
                      activeOpacity={0.7}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${band} years`}
                    >
                      <Text style={[styles.segmentText, { fontSize: s(15) }, on && styles.segmentTextOn]}>{band.replace('-', '–')}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Sound and voice */}
            <View style={styles.group}>
              <View style={[styles.row, { paddingHorizontal: s(16), paddingVertical: s(12), gap: s(16) }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={label}>Voice</Text>
                  <Text style={hint}>Reads questions and praise aloud. Best for kids who don’t read yet</Text>
                  {voiceEnabled && Platform.OS === 'ios' && !hasNiceVoice() && (
                    <Text style={[hint, { marginTop: 4 }]}>
                      For Kaiten’s best voice, download “Evan (Enhanced)” or “Nathan (Enhanced)” in Settings → Accessibility →
                      Spoken Content → Voices → English, then reopen Solimo
                    </Text>
                  )}
                </View>
                <Switch
                  value={voiceEnabled}
                  onValueChange={handleVoiceChange}
                  trackColor={{ false: SWITCH_OFF, true: TEAL }}
                  ios_backgroundColor={SWITCH_OFF}
                  thumbColor="#FFFFFF"
                />
              </View>

              <TouchableOpacity
                style={[styles.row, styles.rowLine, { paddingHorizontal: s(16), paddingVertical: s(12), gap: s(16) }]}
                onPress={() => {
                  onClose();
                  router.push('/voice');
                }}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel="Record Kaiten's voice"
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={label}>Kaiten’s voice</Text>
                  <Text style={hint}>
                    {recorded === 0
                      ? 'Record your child saying Kaiten’s lines, so Kaiten talks in a real kid’s voice. Recordings stay on this device'
                      : `${recorded} of ${RECORDABLE.length} lines in your child’s voice`}
                  </Text>
                </View>
                <Chevron size={s(18)} />
              </TouchableOpacity>

              <View style={[styles.row, styles.rowLine, { paddingHorizontal: s(16), paddingVertical: s(12), gap: s(16) }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={label}>Sound effects</Text>
                  <Text style={hint}>Dings for right and wrong answers</Text>
                </View>
                <Switch
                  value={soundEnabled}
                  onValueChange={handleSoundChange}
                  trackColor={{ false: SWITCH_OFF, true: TEAL }}
                  ios_backgroundColor={SWITCH_OFF}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* What the child is practicing (spaced repetition queue) */}
            <View style={{ gap: s(8) }}>
              <View style={{ gap: 2 }}>
                <Text style={label}>Practicing now</Text>
                <Text style={hint}>
                  {practice.length === 0
                    ? 'Nothing yet. Questions your child misses show up here and come back 1, 3 and 7 days later until mastered'
                    : 'Missed questions come back 1, 3 and 7 days later. The stones fill in as each one is mastered'}
                </Text>
              </View>
              {practice.length > 0 && (
                <View style={[styles.group, { paddingVertical: s(4) }]}>
                  {practice.slice(0, 8).map((item) => {
                    const island = getIslandByActivityId(item.activity);
                    return (
                      <View
                        key={`${item.ageBand}:${item.key}`}
                        style={[styles.practiceRow, { minHeight: s(40), paddingHorizontal: s(16), paddingVertical: s(4), gap: s(12) }]}
                        accessible
                        accessibilityLabel={`${item.label}, ${item.box - 1} of 3 steps mastered`}
                      >
                        <Art emoji={island.emoji} size={s(24)} />
                        <Text style={[styles.practiceLabel, { fontSize: s(15) }]} numberOfLines={2}>
                          {item.label}
                        </Text>
                        <Stones done={item.box - 1} size={s(10)} />
                      </View>
                    );
                  })}
                  {practice.length > 8 && (
                    <Text style={[hint, { paddingHorizontal: s(16), paddingVertical: s(8) }]}>{practice.length - 8} more</Text>
                  )}
                </View>
              )}
            </View>

            {/* Progress: quiet, with the one that can't be undone in red */}
            <View style={styles.group}>
              <TouchableOpacity
                onPress={handleResetToday}
                style={[styles.row, { paddingHorizontal: s(16), minHeight: s(48) }]}
                activeOpacity={0.6}
                accessibilityRole="button"
              >
                <Text style={[styles.action, { fontSize: s(15) }]}>Play today’s trail again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleResetAll}
                style={[styles.row, styles.rowLine, { paddingHorizontal: s(16), minHeight: s(48) }]}
                activeOpacity={0.6}
                accessibilityRole="button"
              >
                <Text style={[styles.action, styles.danger, { fontSize: s(15) }]}>Reset all progress…</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={[styles.done, { height: s(48) }]}
              activeOpacity={0.8}
              accessibilityRole="button"
            >
              <Text style={[styles.doneText, { fontSize: s(16) }]}>Done</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** The weekly note: which days, how many questions, what's going well and what's tricky */
function WeekNote({ week, ageBand, s }: { week: WeekSummary; ageBand: AgeBand; s: (n: number) => number }) {
  const label = [styles.label, { fontSize: s(15) }];
  const hint = [styles.hint, { fontSize: s(13), lineHeight: s(19) }];
  const diff = week.questions - week.lastWeekQuestions;
  const compare =
    week.lastWeekQuestions === 0
      ? null
      : diff === 0
        ? 'Same as last week'
        : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than last week`;
  const skill = (a: ActivityId) => skillName(a, ageBand);
  const dot = s(28);
  return (
    <View style={{ gap: s(8) }}>
      <Text style={label}>This week</Text>
      <View style={[styles.group, { padding: s(16), gap: s(16) }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} accessible accessibilityLabel={`Played ${week.played.filter(Boolean).length} of 7 days this week`}>
          {week.played.map((on, i) => (
            <View
              key={i}
              style={[
                styles.day,
                { width: dot, height: dot, borderRadius: dot / 2 },
                on && styles.dayOn,
                i === week.todayIndex && !on && styles.dayToday,
              ]}
            >
              <Text style={[styles.dayText, { fontSize: s(12) }, on && styles.dayTextOn, i > week.todayIndex && styles.dayTextLater]}>
                {DAY_LETTERS[i]}
              </Text>
            </View>
          ))}
        </View>

        {week.questions === 0 ? (
          <Text style={hint}>No games yet this week. This fills in as your child plays</Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: s(24) }}>
              <View style={{ gap: 2 }}>
                <Text style={[styles.figure, { fontSize: s(28) }]}>{week.questions}</Text>
                <Text style={hint}>questions</Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text style={[styles.figure, { fontSize: s(28) }]}>{Math.round((week.right / week.questions) * 100)}%</Text>
                <Text style={hint}>right</Text>
              </View>
              {compare && (
                <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'flex-end' }}>
                  <Text style={[hint, { textAlign: 'right' }]}>{compare}</Text>
                </View>
              )}
            </View>
            {(week.best || week.tricky) && (
              <View style={[styles.rowLine, { paddingTop: s(12), gap: s(8) }]}>
                {week.best && (
                  <View style={[styles.row, { gap: s(12) }]}>
                    <Art emoji={getIslandByActivityId(week.best).emoji} size={s(22)} />
                    <Text style={[styles.hint, { fontSize: s(14), flex: 1 }]}>
                      Doing great at <Text style={[styles.label, { fontSize: s(14) }]}>{skill(week.best)}</Text>
                    </Text>
                  </View>
                )}
                {week.tricky && (
                  <View style={[styles.row, { gap: s(12) }]}>
                    <Art emoji={getIslandByActivityId(week.tricky).emoji} size={s(22)} />
                    <Text style={[styles.hint, { fontSize: s(14), flex: 1 }]}>
                      Still learning <Text style={[styles.label, { fontSize: s(14) }]}>{skill(week.tricky)}</Text>, a good one to play together
                    </Text>
                  </View>
                )}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}

/** The row's way forward: a thin line chevron */
function Chevron({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 5l7 7-7 7" stroke={MUTED} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Three stepping stones toward mastery: the done ones filled in teal */
function Stones({ done, size }: { done: number; size: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.5 }}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{
            width: size * 1.4,
            height: size,
            borderRadius: size,
            backgroundColor: i < done ? TEAL : 'transparent',
            borderWidth: 1.5,
            borderColor: i < done ? TEAL : LINE_STRONG,
          }}
        />
      ))}
    </View>
  );
}

/* Warm neutrals from Kaiten's ink and paper, and his teal as the one accent */
const PAPER = '#FBF8F2';
const CARD = '#FFFFFF';
const RAISED = '#F1ECE3';
const PRIMARY = '#2B2118';
const SECONDARY = '#5E554A';
const MUTED = '#8A8176';
const LINE = 'rgba(43,33,24,0.08)';
const LINE_STRONG = 'rgba(43,33,24,0.22)';
const SWITCH_OFF = '#DDD6CA';
const TEAL = '#3FA7A3';
/** Teal dark enough for white text on it, and for teal text on paper */
const TEAL_INK = '#23807B';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(30, 22, 15, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: PAPER,
    borderRadius: 20,
    overflow: 'hidden',
  },
  title: { fontWeight: '700', color: PRIMARY },
  label: { fontWeight: '600', color: PRIMARY },
  hint: { color: SECONDARY },
  segments: { flexDirection: 'row', backgroundColor: RAISED, gap: 4 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: TEAL_INK },
  segmentText: { fontWeight: '600', color: SECONDARY },
  segmentTextOn: { color: '#FFFFFF' },
  group: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: LINE,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowLine: { borderTopWidth: 1, borderTopColor: LINE },
  practiceRow: { flexDirection: 'row', alignItems: 'center' },
  practiceLabel: { flex: 1, color: PRIMARY },
  action: { fontWeight: '600', color: PRIMARY },
  danger: { color: '#C2412D' },
  done: { borderRadius: 12, backgroundColor: PRIMARY, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#FFFFFF', fontWeight: '700' },
  testerBox: { backgroundColor: RAISED, borderRadius: 14 },
  day: { alignItems: 'center', justifyContent: 'center', backgroundColor: RAISED },
  dayOn: { backgroundColor: TEAL_INK },
  dayToday: { borderWidth: 1.5, borderColor: TEAL_INK, backgroundColor: 'transparent' },
  dayText: { fontWeight: '600', color: SECONDARY },
  dayTextOn: { color: '#FFFFFF' },
  dayTextLater: { color: MUTED },
  figure: { fontWeight: '600', color: PRIMARY, fontVariant: ['tabular-nums'] },
  testerButton: { backgroundColor: CARD, borderRadius: 10, borderWidth: 1, borderColor: LINE, justifyContent: 'center' },
  testerText: { fontWeight: '600', color: PRIMARY },
});

export default ParentCornerModal;
