import { useCallback, useEffect, useRef, useState } from 'react';
import { useSetAtom } from 'jotai';
import { characterMoodAtom } from '@/atoms/characterMood';

/** Misses on one question before the right answer starts to glow */
export const HINT_AFTER_MISSES = 2;

/**
 * Gentle hints: after two misses on a question, the right answer glows and
 * the explorers whisper "try the glowing one". Every child ends every
 * question with a win, and never stays stuck long enough to give up.
 * (The first miss still counts for spaced repetition, so it comes back.)
 */
export function useAnswerHint(questionIndex: number) {
  const [misses, setMisses] = useState(0);
  const missesRef = useRef(0);
  const setMood = useSetAtom(characterMoodAtom);

  useEffect(() => {
    missesRef.current = 0;
    setMisses(0);
  }, [questionIndex]);

  const noteMiss = useCallback(() => {
    missesRef.current += 1;
    setMisses(missesRef.current);
    if (missesRef.current === HINT_AFTER_MISSES) {
      // After the "try again" reaction has played
      setTimeout(() => {
        setMood('hint');
        setTimeout(() => setMood('idle'), 1800);
      }, 1100);
    }
  }, [setMood]);

  return { showHint: misses >= HINT_AFTER_MISSES, noteMiss };
}
