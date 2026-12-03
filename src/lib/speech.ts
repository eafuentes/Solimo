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

export function speak(text: string, options?: Speech.SpeechOptions): void {
  if (!voiceEnabled) {
    // Callers often await onDone before moving on — never leave them hanging.
    options?.onDone?.();
    return;
  }
  Speech.speak(text, options);
}

export function stopSpeaking(): void {
  Speech.stop();
}
