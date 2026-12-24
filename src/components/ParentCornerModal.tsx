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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Art } from '@/components/art/StickerArt';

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
    setTesterNote(`✓ ${note}`);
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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.overlay, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <Animated.View
          style={[
            styles.sheet,
            {
              maxHeight: height - insets.top - insets.bottom - 32,
              transform: [{ translateY: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }) }],
            },
          ]}
        >
          <ScrollView contentContainerStyle={{ padding: s(24) }} bounces={false}>
            <Text
              style={[styles.title, { fontSize: s(28) }]}
              onPress={() => void tapTitle()}
              suppressHighlighting
            >
              Parent Corner
            </Text>

            {tester && (
              <View style={styles.testerBox}>
                <Text style={[styles.sectionLabel, { fontSize: s(16), marginBottom: 2 }]}>🧪 Tester tools</Text>
                <Text style={[styles.switchHint, { fontSize: s(13), marginBottom: 6 }]}>
                  Shortcuts for trying things out. Close this to see the changes on the meadow.
                </Text>
                {[
                  { label: '🎒 Fill backpack with build pieces', note: 'Backpack filled for the current build', run: testerFillPieces },
                  { label: '🌳 Finish the treehouse', note: 'Treehouse finished, rocket site is next', run: () => testerFinishThrough('treehouse') },
                  { label: '🚀 Finish the rocket (tap it to fly)', note: 'Rocket finished, tap it on the meadow', run: () => testerFinishThrough('rocket') },
                  { label: '🏰 Finish every build', note: 'All builds finished', run: () => testerFinishThrough('castle') },
                  { label: '🏘️ Unlock all town pieces', note: 'Town pieces unlocked', run: testerOpenTown },
                  { label: '🎟️ Add 100 tickets', note: '100 tickets added', run: () => addBonusTickets(100) },
                ].map((t) => (
                  <TouchableOpacity
                    key={t.label}
                    onPress={testerAction(t.note, t.run)}
                    style={[styles.testerButton, { paddingVertical: s(10) }]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.testerText, { fontSize: s(15) }]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/space');
                  }}
                  style={[styles.testerButton, { paddingVertical: s(10) }]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.testerText, { fontSize: s(15) }]}>🌌 Go to space now</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/dinos');
                  }}
                  style={[styles.testerButton, { paddingVertical: s(10) }]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.testerText, { fontSize: s(15) }]}>🦕 Go to Dinosaur Valley now</Text>
                </TouchableOpacity>
                {!!testerNote && (
                  <Text style={[styles.switchHint, { fontSize: s(13), marginTop: 6, color: '#047857' }]}>{testerNote}</Text>
                )}
              </View>
            )}

            <Text style={[styles.sectionLabel, { fontSize: s(16) }]}>Age band</Text>
            <View style={styles.ageGrid}>
              {(['3-4', '5-6', '7-8', '9-10'] as AgeBand[]).map((band) => (
                <TouchableOpacity
                  key={band}
                  onPress={() => handleAgeBandChange(band)}
                  style={[
                    styles.ageBandButton,
                    { paddingVertical: s(12) },
                    ageBand === band ? styles.ageBandButtonActive : styles.ageBandButtonInactive,
                  ]}
                  activeOpacity={0.7}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: ageBand === band }}
                >
                  <Text style={[styles.ageBandText, { fontSize: s(16) }]}>{band} years</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionLabel, { fontSize: s(16), marginBottom: 2 }]}>Voice</Text>
                <Text style={[styles.switchHint, { fontSize: s(13) }]}>
                  Reads questions and praise aloud. Recommended for kids who don't read yet.
                </Text>
                {voiceEnabled && Platform.OS === 'ios' && !hasNiceVoice() && (
                  <Text style={[styles.switchHint, styles.voiceTip, { fontSize: s(12) }]}>
                    💡 For Kaiten's best voice, download “Evan (Enhanced)” or “Nathan (Enhanced)” in
                    Settings → Accessibility → Spoken Content → Voices → English, then reopen Solimo.
                  </Text>
                )}
              </View>
              <Switch
                value={voiceEnabled}
                onValueChange={handleVoiceChange}
                trackColor={{ false: '#D1D5DB', true: '#A8E6CF' }}
                thumbColor={voiceEnabled ? '#5FD3B0' : '#F3F4F6'}
              />
            </View>

            {/* Record the child as Kaiten */}
            <TouchableOpacity
              style={styles.switchRow}
              onPress={() => {
                onClose();
                router.push('/voice');
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Record Kaiten's voice"
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionLabel, { fontSize: s(16), marginBottom: 2 }]}>🎙️ Kaiten’s voice</Text>
                <Text style={[styles.switchHint, { fontSize: s(13) }]}>
                  {recorded === 0
                    ? 'Record your child saying Kaiten’s lines, so Kaiten talks in a real kid’s voice.'
                    : `${recorded} of ${RECORDABLE.length} lines in your child’s voice. Tap to record more.`}
                </Text>
              </View>
              <Text style={[styles.chevron, { fontSize: s(22) }]}>›</Text>
            </TouchableOpacity>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionLabel, { fontSize: s(16), marginBottom: 2 }]}>Sound effects</Text>
                <Text style={[styles.switchHint, { fontSize: s(13) }]}>Dings for right and wrong answers.</Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={handleSoundChange}
                trackColor={{ false: '#D1D5DB', true: '#A8E6CF' }}
                thumbColor={soundEnabled ? '#5FD3B0' : '#F3F4F6'}
              />
            </View>

            {/* What the child is practicing (spaced repetition queue) */}
            <View style={styles.practiceSection}>
              <Text style={[styles.sectionLabel, { fontSize: s(16), marginBottom: 2 }]}>Practicing now</Text>
              <Text style={[styles.switchHint, { fontSize: s(13), marginBottom: 10 }]}>
                {practice.length === 0
                  ? 'Nothing yet. Questions your child misses will show up here and come back 1, 3 and 7 days later until mastered.'
                  : 'Missed questions come back 1, 3 and 7 days later. Dots show progress toward mastery.'}
              </Text>
              {practice.slice(0, 8).map((item) => {
                const island = getIslandByActivityId(item.activity);
                return (
                  <View key={`${item.ageBand}:${item.key}`} style={styles.practiceRow}>
                    <Art emoji={island.emoji} size={s(24)} />
                    <Text style={[styles.practiceLabel, { fontSize: s(14) }]} numberOfLines={1}>
                      {item.label}
                    </Text>
                    <Text style={[styles.practiceDots, { fontSize: s(12) }]}>
                      {[1, 2, 3].map((b) => (b < item.box ? '●' : '○')).join(' ')}
                    </Text>
                  </View>
                );
              })}
              {practice.length > 8 && (
                <Text style={[styles.switchHint, { fontSize: s(13) }]}>+{practice.length - 8} more</Text>
              )}
            </View>

            <TouchableOpacity
              onPress={handleResetToday}
              style={[styles.button, styles.buttonAmber, { paddingVertical: s(14) }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.buttonText, { fontSize: s(16) }]}>Let today's quest be played again</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleResetAll}
              style={[styles.button, styles.buttonRed, { paddingVertical: s(14) }]}
              activeOpacity={0.8}
            >
              <Text style={[styles.buttonText, { fontSize: s(16) }]}>Reset all progress…</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onClose}
              style={[styles.button, styles.buttonClose, { paddingVertical: s(14) }]}
              activeOpacity={0.6}
            >
              <Text style={[styles.buttonText, styles.closeText, { fontSize: s(16) }]}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  voiceTip: { marginTop: 6, color: '#92400E' },
  testerBox: { backgroundColor: '#F5F3FF', borderRadius: 16, padding: 14, marginBottom: 20, gap: 8 },
  testerButton: { backgroundColor: 'white', borderRadius: 12, borderWidth: 2, borderColor: '#DDD6FE', paddingHorizontal: 12 },
  testerText: { fontWeight: '700', color: '#4C1D95' },
  chevron: { color: '#94A3B8', fontWeight: '700' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: 'white',
    borderRadius: 28,
    overflow: 'hidden',
  },
  title: { fontWeight: '900', color: '#1a1a1a', marginBottom: 20 },
  sectionLabel: { fontWeight: '700', color: '#333', marginBottom: 10 },
  ageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  ageBandButton: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 14,
    borderWidth: 3,
    alignItems: 'center',
  },
  ageBandButtonActive: { backgroundColor: '#DBEAFE', borderColor: '#3B82F6' },
  ageBandButtonInactive: { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' },
  ageBandText: { fontWeight: '700', color: '#1a1a1a' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  switchHint: { color: '#64748B' },
  practiceSection: {
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  practiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  practiceLabel: { flex: 1, color: '#1a1a1a', fontWeight: '600' },
  practiceDots: { color: '#8B5CF6', letterSpacing: 1 },
  button: { borderRadius: 14, marginTop: 12 },
  buttonAmber: { backgroundColor: '#F59E0B' },
  buttonRed: { backgroundColor: '#EF4444' },
  buttonClose: { backgroundColor: '#F3F4F6' },
  buttonText: { color: 'white', fontWeight: '700', textAlign: 'center' },
  closeText: { color: '#1a1a1a' },
});

export default ParentCornerModal;
