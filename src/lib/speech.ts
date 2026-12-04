import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { setAudioModeAsync } from 'expo-audio';

/**
 * Single entry point for spoken narration.
 *
 * Respects the parent's "Voice" setting. The flag is cached in memory so
 * speech calls stay synchronous; storage.ts keeps it in sync whenever the
 * setting is read or written.
 */
let voiceEnabled = true;
const listeners = new Set<() => void>();

export function setVoiceEnabledCache(enabled: boolean): void {
  if (!enabled) stopSpeaking();
  if (enabled === voiceEnabled) return;
  voiceEnabled = enabled;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders when the parent changes the Voice setting. */
export function useVoiceEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => voiceEnabled, () => voiceEnabled);
}

export function isVoiceEnabledSync(): boolean {
  return voiceEnabled;
}

/**
 * Remove emoji before speaking: on-screen text like "What color is a 🍓?"
 * would otherwise be read as "strawberry" a second time, or as a symbol name.
 */
export function toSpeakable(text: string): string {
  return text
    // Explicit ranges (not \p{...}) so it works on every JS engine
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    // "BLUE + YELLOW": all-caps words can be spelled out letter by letter
    .replace(/\b[A-Z]{2,}\b/g, (w) => w.toLowerCase())
    .replace(/\s\+\s/g, ' and ')
    .replace(/\s+([?!.,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ── Choosing a nicer voice ──────────────────────────────────────

/** Natural-sounding English voices, best first (iOS names; others match by quality) */
const PREFERRED_NAMES = ['Ava', 'Zoe', 'Samantha', 'Allison', 'Nicky', 'Susan', 'Joelle', 'Karen', 'Moira', 'Serena'];
/** Novelty / robotic system voices a child should never hear */
const NOVELTY = /bubbles|bells|boing|whisper|zarvox|trinoids|albert|bad news|good news|jester|organ|superstar|wobble|cellos|deranged|hysterical|bahh|fred|junior|ralph|kathy|rocko|grandma|grandpa|eddy|flo|reed|sandy|shelley/i;

let chosenVoice: string | undefined;
let chosenVoiceIsNice = false;

function scoreVoice(v: Speech.Voice): number {
  if (!v.language?.toLowerCase().startsWith('en') || NOVELTY.test(v.name)) return -1;
  const id = v.identifier.toLowerCase();
  let score = 0;
  if (id.includes('premium')) score += 30;
  if (id.includes('enhanced') || v.quality === Speech.VoiceQuality.Enhanced) score += 20;
  const nameIndex = PREFERRED_NAMES.findIndex((n) => v.name.startsWith(n));
  if (nameIndex >= 0) score += 10 - nameIndex;
  if (v.language === 'en-US') score += 3;
  return score;
}

/**
 * Pick the most natural English voice installed on the device. iPhones and
 * iPads ship "Enhanced"/"Premium" voices that sound far warmer than the
 * default compact one, when the family has downloaded them.
 */
export async function initVoice(): Promise<void> {
  // Speak even with the ring/silent switch on (kids rarely know about it).
  // Done at launch: before, it only happened after the first sound effect,
  // so the welcome line could be silent.
  if (Platform.OS !== 'web') {
    try {
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' });
    } catch {
      // keep going: voice still works with the switch off
    }
  }
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const best = voices
      .map((v) => ({ v, score: scoreVoice(v) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)[0];
    chosenVoice = best?.v.identifier;
    chosenVoiceIsNice = !!best && best.score >= 20;
    // The first utterance after launch is noticeably late on iOS: wake the
    // synthesizer with a silent word so the welcome line starts on time.
    Speech.speak('hi', { voice: chosenVoice, volume: 0, rate: 1.5 });
  } catch {
    chosenVoice = undefined;
  }
}

/** False when only the basic voice is available (the Parent Corner shows a tip) */
export function hasNiceVoice(): boolean {
  return chosenVoiceIsNice;
}

// ── The narrator ────────────────────────────────────────────────
//
// One voice for the whole app. Every line goes through say(), which:
//  - uses one consistent character (a mood only nudges pitch and pace),
//  - never lets two lines trample each other: a new line either interrupts
//    the current one (feedback) or waits for it to finish (the next
//    question), and only the newest waiting line is ever spoken,
//  - leaves a small breath between lines, like a person would,
//  - always resolves, even if the platform never reports "done".

export type VoiceMood = 'question' | 'praise' | 'gentle' | 'count' | 'chat';

/** rate 1 = the platform's normal speed. Slightly slow and barely lifted sounds warm, not squeaky. */
const MOODS: Record<VoiceMood, { pitch: number; rate: number }> = {
  question: { pitch: 1.1, rate: 0.9 },
  praise: { pitch: 1.17, rate: 0.97 },
  gentle: { pitch: 1.06, rate: 0.88 },
  count: { pitch: 1.12, rate: 1.0 },
  chat: { pitch: 1.1, rate: 0.93 },
};

/** iOS can drop an utterance queued in the same instant as stop() */
const STOP_GAP_MS = 70;
/** Pause between one line ending and the next starting */
const BREATH_MS = 220;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let current: { id: number; done: () => void } | null = null;
let utteranceId = 0;
/** Bumped by every request: older lines still waiting their turn give up */
let latestRequest = 0;
let lastEndedAt = 0;
let quietWaiters: Array<() => void> = [];

function endUtterance(id: number) {
  if (!current || current.id !== id) return;
  const c = current;
  current = null;
  lastEndedAt = Date.now();
  c.done();
  const waiters = quietWaiters;
  quietWaiters = [];
  waiters.forEach((w) => w());
}

function untilQuiet(): Promise<void> {
  if (!current) return Promise.resolve();
  return new Promise((r) => quietWaiters.push(r));
}

/** Rough length of a spoken sentence, so the game never cuts a line short */
export function estimateSpeechMs(text: string, rate = 1): number {
  const words = toSpeakable(text).split(/\s+/).filter(Boolean).length;
  const pauses = (text.match(/[.!?,]/g) ?? []).length;
  return Math.min(9000, Math.round((500 + words * 360 + pauses * 220) / Math.max(rate, 0.5)));
}

export interface SayOptions {
  /** true (default): cut off whatever is playing. false: wait for it to finish. */
  interrupt?: boolean;
  /** Checked before speaking: lets a screen withdraw a line that is still waiting */
  isCancelled?: () => boolean;
}

/**
 * Speak a line in the narrator's voice. Resolves when it has been said (or
 * skipped, interrupted or cancelled).
 */
export async function say(text: string, mood: VoiceMood = 'chat', options: SayOptions = {}): Promise<void> {
  const line = toSpeakable(text);
  if (!voiceEnabled || !line) return;
  const request = ++latestRequest;
  const stale = () => request !== latestRequest || !!options.isCancelled?.();

  if (options.interrupt === false) {
    await untilQuiet();
    if (stale()) return;
    const sinceLast = Date.now() - lastEndedAt;
    if (sinceLast < BREATH_MS) await sleep(BREATH_MS - sinceLast);
  } else {
    const wasTalking = !!current || Date.now() - lastEndedAt < 300;
    if (current) endUtterance(current.id);
    Speech.stop();
    if (wasTalking) await sleep(STOP_GAP_MS);
  }
  if (stale() || !voiceEnabled) return;
  // Something else started while we waited for our breath: wait our turn
  if (current) {
    if (options.interrupt === false) return say(text, mood, options);
    endUtterance(current.id);
    Speech.stop();
    await sleep(STOP_GAP_MS);
    if (stale()) return;
  }

  const { pitch, rate } = MOODS[mood];
  const id = ++utteranceId;
  await new Promise<void>((resolve) => {
    current = { id, done: resolve };
    // Some platforms occasionally never call back: never leave the game hanging
    const fallback = setTimeout(() => endUtterance(id), estimateSpeechMs(line, rate) + 1500);
    const end = () => {
      clearTimeout(fallback);
      endUtterance(id);
    };
    try {
      Speech.speak(line, {
        language: 'en',
        voice: chosenVoice,
        pitch,
        rate,
        onDone: end,
        onStopped: end,
        onError: end,
      });
    } catch {
      end();
    }
  });
}

/**
 * Older call style, kept for anything that passes raw options. Prefer say().
 */
export function speak(text: string, options?: Speech.SpeechOptions): void {
  void say(text, 'chat').then(() => options?.onDone?.());
}

/** True while the narrator is mid-line */
export function isSpeaking(): boolean {
  return current !== null;
}

/** Wait (up to maxMs) for whatever is being said to finish */
export async function waitForSilence(maxMs = 4000): Promise<void> {
  await Promise.race([untilQuiet(), sleep(maxMs)]);
}

/** Silence now, and drop any line still waiting its turn */
export function stopSpeaking(): void {
  latestRequest++;
  if (current) endUtterance(current.id);
  Speech.stop();
}
