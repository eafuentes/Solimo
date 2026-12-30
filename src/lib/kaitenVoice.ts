import { KAITEN_CLIPS } from './kaitenVoice.generated';
import { lineKey } from './voiceLines';

/**
 * Kaiten's recorded voice: every sentence he says, pre-recorded and bundled
 * with the app (scripts/voice makes them). Nothing is fetched at runtime.
 *
 * Lines are matched sentence by sentence, so "Blue! Yay!" plays the "Blue!"
 * clip, then the "Yay!" clip. A line with any sentence not recorded keeps
 * the system voice for the whole line, so one line is never two voices.
 */

/** A spoken line in sentences. The recording script splits the same way. */
export function voiceSentences(speakable: string): string[] {
  return speakable
    // ...but not after a lone capital, so "T. rex" stays one sentence
    .split(/(?<=[.!?…])(?<!\b[A-Z]\.)\s+/)
    .map((s) => s.trim())
    .filter((s) => /[a-z0-9]/i.test(s));
}

/** The clips for a line (already made speakable), or null if any sentence is missing */
export function kaitenClipsFor(speakable: string): number[] | null {
  const whole = KAITEN_CLIPS[lineKey(speakable)];
  if (whole) return [whole];
  const parts = voiceSentences(speakable);
  if (parts.length === 0) return null;
  const clips: number[] = [];
  for (const p of parts) {
    const c = KAITEN_CLIPS[lineKey(p)];
    if (!c) {
      if (__DEV__) console.log('[kaiten voice] not recorded:', JSON.stringify(p));
      return null;
    }
    clips.push(c);
  }
  return clips;
}
