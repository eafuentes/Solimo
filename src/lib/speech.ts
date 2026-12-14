import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { recordingFor } from './voiceLines';
import { kaitenClipsFor } from './kaitenVoice';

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
    // Math reads as math: "63 + 24" is "63 plus 24", never "63 and 24"
    .replace(/(\d)\s*\+\s*(?=\d)/g, '$1 plus ')
    .replace(/(\d)\s+[-−]\s+(?=\d)/g, '$1 minus ')
    .replace(/(\d)\s*×\s*(?=\d)/g, '$1 times ')
    .replace(/(\d)\s*÷\s*(?=\d)/g, '$1 divided by ')
    // "BLUE + YELLOW mixed": colors mix "and"
    .replace(/\s\+\s/g, ' and ')
    .replace(/\s+([?!.,])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ── Choosing a nicer voice ──────────────────────────────────────

/**
 * The narrator is Kaiten, a 5-year-old boy: male voices, best first, lifted in
 * pitch so they sound young (no system voice is a child's). iOS names first,
 * then common Android/web ones.
 */
const BOY_NAMES = ['Evan', 'Nathan', 'Tom', 'Aaron', 'Alex', 'Oliver', 'Arthur', 'Daniel', 'Gordon', 'Rishi', 'Lee'];
const MALE_HINT = /\bmale\b|david|mark|guy|george|ryan|james/i;
/** Novelty / robotic system voices a child should never hear */
const NOVELTY = /bubbles|bells|boing|whisper|zarvox|trinoids|albert|bad news|good news|jester|organ|superstar|wobble|cellos|deranged|hysterical|bahh|fred|junior|ralph|kathy|rocko|grandma|grandpa|eddy|flo|reed|sandy|shelley/i;

let chosenVoice: string | undefined;
let chosenVoiceIsNice = false;
/**
 * A man's voice lifted a little sounds younger; a woman's voice is left as it is.
 * Kept small on purpose: lifting a system voice further (it once was ~1.3–1.4
 * with the moods) is exactly what makes it sound robotic and squeaky.
 */
let pitchLift = 1;

function isBoyVoice(v: Speech.Voice): boolean {
  return BOY_NAMES.some((n) => v.name.startsWith(n)) || (MALE_HINT.test(v.name) && !/female/i.test(v.name));
}

function scoreVoice(v: Speech.Voice): number {
  if (!v.language?.toLowerCase().startsWith('en') || NOVELTY.test(v.name)) return -1;
  const id = v.identifier.toLowerCase();
  let score = 0;
  if (id.includes('premium')) score += 30;
  if (id.includes('enhanced') || v.quality === Speech.VoiceQuality.Enhanced) score += 20;
  const nameIndex = BOY_NAMES.findIndex((n) => v.name.startsWith(n));
  // A boy's voice matters more than polish: Kaiten must never sound like a girl
  if (nameIndex >= 0) score += 50 - nameIndex;
  else if (isBoyVoice(v)) score += 40;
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
    const id = best?.v.identifier.toLowerCase() ?? '';
    chosenVoiceIsNice = !!best && isBoyVoice(best.v) && (id.includes('premium') || id.includes('enhanced') || best.v.quality === Speech.VoiceQuality.Enhanced);
    pitchLift = best && isBoyVoice(best.v) ? 1.1 : 1;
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

/**
 * rate 1 = the platform's normal speed. Slightly slow and barely lifted sounds
 * warm, not squeaky. With the boy lift on top, every mood stays within about
 * 1.13–1.21: a natural range, where the old 1.29–1.43 sounded synthetic.
 */
const MOODS: Record<VoiceMood, { pitch: number; rate: number }> = {
  question: { pitch: 1.05, rate: 0.92 },
  praise: { pitch: 1.1, rate: 0.98 },
  gentle: { pitch: 1.03, rate: 0.9 },
  count: { pitch: 1.06, rate: 1.0 },
  chat: { pitch: 1.05, rate: 0.95 },
};

/**
 * iOS finishes a stop() asynchronously: a line queued right after it can be
 * swallowed (heard as "the voice went mute"). Only stop when something is
 * actually playing, and always leave this gap afterwards.
 */
const STOP_GAP_MS = 150;
/** A line that hasn't started by now was dropped by the engine: say it again */
const START_WATCHDOG_MS = 1200;
/** Pause between one line ending and the next starting */
const BREATH_MS = 220;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The line that owns the voice right now (it may still be in its stop gap) */
let current: { id: number; done: () => void; speaking: boolean } | null = null;
let utteranceId = 0;
/** Bumped by interrupting lines and stopSpeaking(): everything older gives up */
let interruptEpoch = 0;
/** Bumped by waiting lines: only the newest waiting line is spoken */
let queuedEpoch = 0;
let lastEndedAt = 0;
/** When the engine (or a recording) was last told to stop: the next line waits STOP_GAP_MS after it */
let lastStopAt = 0;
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

// ── The child's own recordings ──────────────────────────────────
// A line recorded in the Parent Corner plays instead of the computer voice.

let clipPlayer: ReturnType<typeof createAudioPlayer> | null = null;
let clipPlaying = false;

function stopClip() {
  if (!clipPlaying) return;
  clipPlaying = false;
  try {
    clipPlayer?.pause();
  } catch {
    // already stopped
  }
}

/** Stop whatever is making sound: the computer voice or a recording */
function stopVoice(wasSpeaking: boolean) {
  if (clipPlaying) stopClip();
  else if (wasSpeaking) Speech.stop();
  else return;
  lastStopAt = Date.now();
}

/** Wait out the gap after the last stop, so the engine doesn't swallow the next line */
async function afterStopGap(): Promise<void> {
  const left = lastStopAt + STOP_GAP_MS - Date.now();
  if (left > 0) await sleep(left);
}

/**
 * Play clips one after another for utterance id (a recording, or Kaiten's
 * recorded sentences); resolves the utterance when the last one ends.
 */
function playClips(sources: Array<string | number>, id: number) {
  let i = 0;
  const playNext = () => {
    if (current?.id !== id) return; // interrupted: whoever took over stopped the player
    if (i >= sources.length) {
      clipPlaying = false;
      endUtterance(id);
      return;
    }
    playOne(sources[i++], id, playNext);
  };
  playNext();
}

function playOne(source: string | number, id: number, next: () => void) {
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    clearTimeout(fallback);
    sub?.remove();
    next();
  };
  // Clips are short; never leave the game waiting on a stuck player
  const fallback = setTimeout(end, 12000);
  let sub: { remove: () => void } | undefined;
  try {
    const src = typeof source === 'string' ? { uri: source } : source;
    // Keep the audio session on when it ends (see KEEP_SESSION in sfx.ts)
    if (!clipPlayer) clipPlayer = createAudioPlayer(src, { keepAudioSessionActive: true });
    else clipPlayer.replace(src);
    clipPlayer.volume = 1;
    sub = clipPlayer.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish) end();
    });
    clipPlaying = true;
    clipPlayer.play();
  } catch {
    end();
  }
}

function untilQuiet(): Promise<void> {
  if (!current) return Promise.resolve();
  return new Promise((r) => quietWaiters.push(r));
}

/** Rough length of a spoken sentence, so the game never cuts a line short */
export function estimateSpeechMs(text: string, rate = 1): number {
  const words = toSpeakable(text).split(/\s+/).filter(Boolean).length;
  const pauses = (text.match(/[.!?,]/g) ?? []).length;
  return Math.round((500 + words * 360 + pauses * 220) / Math.max(rate, 0.5));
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
  const interrupt = options.interrupt !== false;
  const myInterrupt = interrupt ? ++interruptEpoch : interruptEpoch;
  const myQueued = interrupt ? queuedEpoch : ++queuedEpoch;
  const stale = () =>
    myInterrupt !== interruptEpoch || (!interrupt && myQueued !== queuedEpoch) || !!options.isCancelled?.();

  const id = ++utteranceId;
  let resolveDone!: () => void;
  const finished = new Promise<void>((r) => (resolveDone = r));

  if (interrupt) {
    // Take the voice now, so waiting lines keep waiting through the stop gap
    const prev = current;
    if (prev) endUtterance(prev.id);
    current = { id, done: resolveDone, speaking: false };
    if (prev) stopVoice(prev.speaking);
  } else {
    for (;;) {
      await untilQuiet();
      if (stale()) return;
      const sinceLast = Date.now() - lastEndedAt;
      if (sinceLast < BREATH_MS) await sleep(BREATH_MS - sinceLast);
      if (stale()) return;
      if (!current) break; // our turn
    }
    current = { id, done: resolveDone, speaking: false };
  }
  // Also covers a stopSpeaking() just before this line (leaving a screen, then
  // the next screen talks at once): without the gap iOS can swallow the line
  await afterStopGap();
  if (current?.id !== id) return; // someone interrupted us before we began
  if (stale() || !voiceEnabled) {
    endUtterance(id);
    return;
  }

  // His own voice, if he recorded this line; else Kaiten's recorded voice
  const own = recordingFor(line);
  const clips = own ? [own] : kaitenClipsFor(line);
  if (clips) {
    current.speaking = true;
    playClips(clips, id);
    await finished;
    return;
  }

  const { pitch: moodPitch, rate } = MOODS[mood];
  const pitch = Math.min(2, moodPitch * pitchLift);
  current.speaking = true;
  let started = false;
  let retried = false;
  /**
   * Each Speech.speak() is one attempt. Callbacks from an attempt we gave up
   * on are ignored: otherwise a slow first attempt that starts after the retry
   * is heard twice, and every later line queues behind the copy (the voice
   * runs "behind" the game).
   */
  let attempt = 0;
  // Generous: a normal line always ends through onDone. This only rescues a
  // broken engine, and ending early would let the next line queue behind it.
  let fallback = setTimeout(() => end(), estimateSpeechMs(line, rate) * 1.5 + START_WATCHDOG_MS * 2 + 2000);
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const end = () => {
    clearTimeout(fallback);
    clearTimeout(watchdog);
    attempt++; // ignore anything the engine still reports for this line
    endUtterance(id);
  };
  const retry = () => {
    retried = true;
    attempt++;
    clearTimeout(fallback);
    fallback = setTimeout(() => end(), estimateSpeechMs(line, rate) * 1.5 + 2000);
    // Clear the engine first: whatever is in it (a stale line, or our own
    // dropped attempt) would otherwise play before us, or alongside
    try {
      Speech.stop();
    } catch {
      // nothing to stop
    }
    lastStopAt = Date.now();
    setTimeout(() => {
      if (current?.id === id) speakNow();
    }, STOP_GAP_MS);
  };
  const speakNow = () => {
    const mine = ++attempt;
    const live = () => mine === attempt && current?.id === id;
    Speech.speak(line, {
      language: 'en',
      voice: chosenVoice,
      pitch,
      rate,
      onStart: () => {
        if (live()) started = true;
      },
      onDone: () => {
        if (live()) end();
      },
      onStopped: () => {
        if (!live()) return;
        // Swallowed before it began, and nobody asked for it to stop: retry once
        if (!started && !retried) {
          retry();
          return;
        }
        end();
      },
      onError: () => {
        if (live()) end();
      },
    });
  };
  const checkStarted = async (graceLeft: number) => {
    if (started || retried || current?.id !== id) return;
    let busy = false;
    try {
      busy = await Speech.isSpeakingAsync();
    } catch {
      // assume dropped
    }
    if (started || retried || current?.id !== id) return;
    // Busy but not started: a slow first start (give it a little longer), or
    // something stale still talking. Silent: the line was dropped.
    if (busy && graceLeft > 0) {
      watchdog = setTimeout(() => void checkStarted(0), graceLeft);
      return;
    }
    retry();
  };
  watchdog = setTimeout(() => void checkStarted(800), START_WATCHDOG_MS);
  try {
    speakNow();
  } catch {
    end();
  }
  await finished;
}

/**
 * Older call style, kept for anything that passes raw options. Prefer say().
 */
export function speak(text: string, options?: Speech.SpeechOptions): void {
  void say(text, 'chat').then(() => options?.onDone?.());
}

// ── What the game is asking right now ───────────────────────────
// A child who can't read needs to hear the question again whenever they
// want: tapping Kaiten in a game repeats it, and so does a quiet stretch.

let currentQuestion: string | null = null;

export function setCurrentQuestion(text: string | null): void {
  currentQuestion = text;
}

export function getCurrentQuestion(): string | null {
  return currentQuestion;
}

/** Ask the current question again (cuts off whatever is playing) */
export function repeatQuestion(): boolean {
  if (!currentQuestion) return false;
  void say(currentQuestion, 'question');
  return true;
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
  interruptEpoch++;
  queuedEpoch++;
  const c = current;
  if (!c) return; // nothing playing: a needless stop() can swallow the next line
  endUtterance(c.id);
  stopVoice(c.speaking);
}
