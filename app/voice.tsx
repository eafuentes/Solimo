import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { say, stopSpeaking } from '@/lib/speech';
import { RECORDABLE_GROUPS } from '@/lib/kaitenLines';
import {
  canRecordVoice,
  deleteRecording,
  hasRecording,
  saveRecording,
  useVoiceLinesVersion,
} from '@/lib/voiceLines';

/** Long enough for any line, short enough that a forgotten stop isn't a problem */
const MAX_TAKE_MS = 8000;
const ALL_LINES = RECORDABLE_GROUPS.flatMap((g) => g.lines);

/**
 * Kaiten's voice: a parent and child record Kaiten's lines together. Each
 * recorded line replaces the computer voice for that line everywhere in the
 * app; lines not recorded keep the computer voice. Reached from the Parent
 * Corner (behind the grown-up check).
 */
export default function VoiceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  useVoiceLinesVersion();

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder, 200);
  const [recordingLine, setRecordingLine] = useState<string | null>(null);
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  const done = ALL_LINES.filter(hasRecording).length;
  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  const contentWidth = Math.min(layout.width - sidePad * 2, 720);

  useFocusEffect(useCallback(() => () => stopSpeaking(), []));

  // The red dot breathes while recording
  useEffect(() => {
    if (!recordingLine) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.25, duration: 450, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 450, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [recordingLine, pulse]);

  const backToPlayback = async () => {
    // Recording mode routes sound to the earpiece on iPhone: switch back to the speaker
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(
      () => {}
    );
    // The recorder switches the audio session off when it stops; Kaiten needs it on to talk
    await setIsAudioActiveAsync(true).catch(() => {});
  };

  const stop = async (save: boolean) => {
    const line = recordingLine;
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
    setRecordingLine(null);
    try {
      await recorder.stop();
    } catch {
      // never started
    }
    await backToPlayback();
    if (!save || !line || !recorder.uri) return;
    try {
      await saveRecording(line, recorder.uri);
      // Play it back right away, through the same path the games use
      void say(line, 'chat');
    } catch {
      Alert.alert('Could not save', 'That take could not be saved. Please try again.');
    }
  };

  const record = async (line: string) => {
    if (recordingLine) {
      await stop(recordingLine === line);
      return;
    }
    stopSpeaking();
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Microphone needed',
        'To record Kaiten’s voice, allow the microphone for Solimo in Settings → Privacy → Microphone.'
      );
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecordingLine(line);
      autoStop.current = setTimeout(() => void stop(true), MAX_TAKE_MS);
    } catch {
      await backToPlayback();
      Alert.alert('Could not record', 'The microphone could not start. Please try again.');
    }
  };

  // Leaving mid-take: stop cleanly without saving
  useEffect(
    () => () => {
      if (autoStop.current) clearTimeout(autoStop.current);
    },
    []
  );

  const remove = (line: string) => {
    Alert.alert('Delete this recording?', `“${line}” will use the computer voice again.`, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteRecording(line) },
    ]);
  };

  const seconds = Math.floor((recState.durationMillis ?? 0) / 1000);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, { paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => {
            if (recordingLine) void stop(false);
            router.back();
          }}
          style={[styles.backButton, { width: s(44), height: s(44), borderRadius: s(22) }]}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={{ fontSize: s(24), fontWeight: '700' }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { fontSize: s(24) }]}>🎙️ Kaiten’s voice</Text>
          <Text style={[styles.subtitle, { fontSize: s(14) }]}>
            {done} of {ALL_LINES.length} lines recorded
          </Text>
        </View>
        <View style={{ width: s(44) }} />
      </View>

      <View style={[styles.barTrack, { width: contentWidth, height: s(10) }]}>
        <View style={[styles.barFill, { width: `${(done / ALL_LINES.length) * 100}%` }]} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: sidePad, paddingBottom: insets.bottom + 32, alignItems: 'center' }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: contentWidth, gap: s(14) }}>
          <View style={[styles.tip, { padding: s(14), borderRadius: s(18) }]}>
            {canRecordVoice ? (
              <Text style={[styles.tipText, { fontSize: s(14) }]}>
                Let your child be Kaiten! Read a line out loud, tap the red button, and let them say it their way.
                Tap the square to stop, and it plays back. Every line you record replaces the computer voice; the
                rest keep it. Start with the first group: those are heard the most.
              </Text>
            ) : (
              <Text style={[styles.tipText, { fontSize: s(14) }]}>
                Recording works in the Solimo app on iPhone or iPad.
              </Text>
            )}
          </View>

          {RECORDABLE_GROUPS.map((group) => {
            const groupDone = group.lines.filter(hasRecording).length;
            return (
              <View key={group.title} style={[styles.group, { padding: s(12), borderRadius: s(18) }]}>
                <View style={styles.groupHeader}>
                  <Text style={[styles.groupTitle, { fontSize: s(17) }]}>
                    {group.emoji} {group.title}
                  </Text>
                  <Text style={[styles.groupCount, { fontSize: s(13) }]}>
                    {groupDone}/{group.lines.length}
                  </Text>
                </View>
                {group.lines.map((line) => {
                  const recorded = hasRecording(line);
                  const isThis = recordingLine === line;
                  const btn = s(44);
                  return (
                    <View key={line} style={[styles.row, isThis && styles.rowRecording, { paddingVertical: s(8) }]}>
                      <Text style={[styles.lineText, { fontSize: s(15) }]}>
                        {recorded ? '✅ ' : ''}
                        {line}
                      </Text>
                      {isThis && (
                        <View style={styles.timerRow}>
                          <Animated.View
                            style={[styles.liveDot, { width: s(10), height: s(10), borderRadius: s(5), transform: [{ scale: pulse }] }]}
                          />
                          <Text style={[styles.timer, { fontSize: s(13) }]}>{seconds}s</Text>
                        </View>
                      )}
                      {recorded && !isThis && (
                        <>
                          <TouchableOpacity
                            onPress={() => void say(line, 'chat')}
                            disabled={!!recordingLine}
                            style={[styles.iconBtn, { width: btn, height: btn, borderRadius: btn / 2 }]}
                            accessibilityRole="button"
                            accessibilityLabel={`Play “${line}”`}
                          >
                            <Text style={{ fontSize: s(18) }}>▶️</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => remove(line)}
                            disabled={!!recordingLine}
                            style={[styles.iconBtn, { width: btn, height: btn, borderRadius: btn / 2 }]}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete the recording of “${line}”`}
                          >
                            <Text style={{ fontSize: s(16) }}>🗑️</Text>
                          </TouchableOpacity>
                        </>
                      )}
                      {canRecordVoice && (
                        <TouchableOpacity
                          onPress={() => void record(line)}
                          disabled={!!recordingLine && !isThis}
                          style={[
                            styles.recBtn,
                            { width: btn, height: btn, borderRadius: btn / 2 },
                            !!recordingLine && !isThis && styles.disabled,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={isThis ? 'Stop recording' : `Record “${line}”`}
                        >
                          {isThis ? (
                            <View style={[styles.stopSquare, { width: btn * 0.36, height: btn * 0.36 }]} />
                          ) : (
                            <View style={[styles.recDot, { width: btn * 0.42, height: btn * 0.42, borderRadius: btn }]} />
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF9E6' },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  backButton: { backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontWeight: '900', color: '#1a1a1a' },
  subtitle: { color: '#666', marginTop: 2, fontWeight: '600' },
  barTrack: { alignSelf: 'center', backgroundColor: '#FDE68A', borderRadius: 999, overflow: 'hidden', marginBottom: 16 },
  barFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 999 },
  tip: { backgroundColor: '#EFF6FF', borderWidth: 2, borderColor: '#BFDBFE' },
  tipText: { color: '#1E3A8A', fontWeight: '600', lineHeight: 20 },
  group: { backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#FDE68A' },
  groupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  groupTitle: { fontWeight: '900', color: '#1a1a1a' },
  groupCount: { fontWeight: '800', color: '#92400E' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 4,
  },
  rowRecording: { backgroundColor: '#FEF2F2', borderRadius: 12 },
  lineText: { flex: 1, color: '#1a1a1a', fontWeight: '600' },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { backgroundColor: '#EF4444' },
  timer: { color: '#DC2626', fontWeight: '800' },
  iconBtn: { backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  recBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recDot: { backgroundColor: '#EF4444' },
  stopSquare: { backgroundColor: '#DC2626', borderRadius: 3 },
  disabled: { opacity: 0.35 },
});
