import { useSyncExternalStore } from 'react';
import * as Speech from 'expo-speech';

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
  if (!enabled) Speech.stop();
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
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const best = voices
      .map((v) => ({ v, score: scoreVoice(v) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)[0];
    chosenVoice = best?.v.identifier;
    chosenVoiceIsNice = !!best && best.score >= 20;
  } catch {
    chosenVoice = undefined;
  }
}

/** False when only the basic voice is available (the Parent Corner shows a tip) */
export function hasNiceVoice(): boolean {
  return chosenVoiceIsNice;
}

/**
 * High pitch makes text-to-speech sound squeaky and robotic. Keep the
 * playful lift callers ask for, but much gentler (1.4 → 1.14).
 */
function softenPitch(pitch?: number): number {
  return 1 + ((pitch ?? 1) - 1) * 0.35;
}

// ── Speaking ────────────────────────────────────────────────────

/** Rough length of a spoken sentence, so the game never cuts a line short */
export function estimateSpeechMs(text: string, rate = 1): number {
  const words = toSpeakable(text).split(/\s+/).filter(Boolean).length;
  const pauses = (text.match(/[.!?,]/g) ?? []).length;
  return Math.min(9000, Math.round((500 + words * 360 + pauses * 220) / Math.max(rate, 0.5)));
}

export function speak(text: string, options?: Speech.SpeechOptions): void {
  text = toSpeakable(text);
  if (!voiceEnabled || !text) {
    // Callers often await onDone before moving on — never leave them hanging.
    options?.onDone?.();
    return;
  }
  Speech.speak(text, {
    ...options,
    voice: options?.voice ?? chosenVoice,
    pitch: softenPitch(options?.pitch),
  });
}

/** Wait (up to maxMs) for whatever is being said to finish */
export async function waitForSilence(maxMs = 4000): Promise<void> {
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    let speaking = false;
    try {
      speaking = await Speech.isSpeakingAsync();
    } catch {
      return;
    }
    if (!speaking) return;
    await new Promise((r) => setTimeout(r, 120));
  }
}

export function stopSpeaking(): void {
  Speech.stop();
}
