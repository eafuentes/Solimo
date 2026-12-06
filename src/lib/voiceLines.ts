import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Kaiten's real voice: lines a child recorded in the Parent Corner.
 *
 * Recordings live in the app's documents folder (kept by iOS, unlike the
 * cache) and an index in AsyncStorage maps each line to its file. The
 * narrator (speech.ts) plays the recording when one exists and falls back to
 * the computer voice for every other line.
 */
const KEY = 'solimo_voiceLines';

/** Recording needs the native microphone and file system */
export const canRecordVoice = Platform.OS !== 'web';

/** "Hmm… try again!" and "hmm, try again" are the same line */
export function lineKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

let index: Record<string, string> = {};
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version++;
  listeners.forEach((l) => l());
}

function folder(): Directory {
  return new Directory(Paths.document, 'kaiten-voice');
}

/** Read the index once at launch */
export async function loadVoiceLines(): Promise<void> {
  if (loaded || !canRecordVoice) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    index = raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    index = {};
  }
  loaded = true;
  changed();
}

async function saveIndex() {
  await AsyncStorage.setItem(KEY, JSON.stringify(index)).catch(() => {});
  changed();
}

/** The file to play for a line, if the child recorded it */
export function recordingFor(text: string): string | null {
  if (!canRecordVoice) return null;
  const name = index[lineKey(text)];
  if (!name) return null;
  try {
    const f = new File(folder(), name);
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

/** Keep a fresh recording (a temporary file from the recorder) for a line */
export async function saveRecording(text: string, tempUri: string): Promise<void> {
  const key = lineKey(text);
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  // A new name each time, so the player never serves an old cached take
  const name = `${key.replace(/ /g, '-').slice(0, 40)}-${Date.now()}.m4a`;
  const old = index[key];
  new File(tempUri).move(new File(dir, name));
  index[key] = name;
  await saveIndex();
  if (old) removeFile(old);
}

export async function deleteRecording(text: string): Promise<void> {
  const key = lineKey(text);
  const old = index[key];
  if (!old) return;
  delete index[key];
  await saveIndex();
  removeFile(old);
}

function removeFile(name: string) {
  try {
    const f = new File(folder(), name);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Re-renders when a line is recorded or deleted */
export function useVoiceLinesVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => version);
}

export function hasRecording(text: string): boolean {
  return !!index[lineKey(text)];
}
