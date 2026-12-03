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

export function speak(text: string, options?: Speech.SpeechOptions): void {
  text = toSpeakable(text);
  if (!voiceEnabled || !text) {
    // Callers often await onDone before moving on — never leave them hanging.
    options?.onDone?.();
    return;
  }
  Speech.speak(text, options);
}

export function stopSpeaking(): void {
  Speech.stop();
}
