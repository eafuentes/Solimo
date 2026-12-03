import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityId, AgeBand } from '@/types';
import { recordFirstTryCorrect, recordMiss } from '@/lib/review';

interface QueueEntry<Q> {
  q: Q;
  /** 'review' = due from an earlier day; 'retry' = missed earlier this session */
  kind: 'new' | 'review' | 'retry';
}

interface Options<Q> {
  activity: ActivityId;
  ageBand: AgeBand;
  /** This session's questions, already in play order */
  questions: Q[];
  /** Questions due for review (from getDueReviews payloads), asked first */
  reviews?: unknown[];
  /** Index of the question on screen (the game's own counter) */
  index: number;
  keyOf: (q: Q) => string;
  labelOf: (q: Q) => string;
}

/** How many questions later a missed question comes back in the same session */
const RETRY_GAP = 3;

/**
 * The question order for a game session, with spaced repetition built in:
 *
 * 1. Questions due for review (missed on earlier days) come first.
 * 2. Then the session's own questions.
 * 3. A question missed on the first try is asked again a few questions
 *    later, and saved to be reviewed on later days.
 *
 * Games call `reportAnswer(correct)` on every answer; only the first answer
 * to each question counts.
 */
export function useQuestionQueue<Q>({
  activity,
  ageBand,
  questions,
  reviews,
  index,
  keyOf,
  labelOf,
}: Options<Q>) {
  const build = useCallback((): QueueEntry<Q>[] => {
    const reviewEntries: QueueEntry<Q>[] = ((reviews ?? []) as Q[])
      .filter((q) => q && typeof q === 'object')
      .map((q) => ({ q, kind: 'review' }));
    const reviewKeys = new Set(reviewEntries.map((e) => keyOf(e.q)));
    // Don't ask a review question twice in a row when the bank has it too
    const fresh = questions
      .filter((q) => !reviewKeys.has(keyOf(q)))
      .map((q) => ({ q, kind: 'new' as const }));
    return [...reviewEntries, ...fresh];
    // keyOf is a pure function per game; questions/reviews define the session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, reviews]);

  const [queue, setQueue] = useState<QueueEntry<Q>[]>(build);
  useEffect(() => {
    setQueue(build());
  }, [build]);

  const answeredRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    answeredRef.current = new Set();
  }, [build]);

  const safeQueue = queue.length > 0 ? queue : build();
  const entry = safeQueue[index % safeQueue.length];

  const reportAnswer = useCallback(
    (correct: boolean) => {
      if (answeredRef.current.has(index)) return;
      answeredRef.current.add(index);
      const q = entry.q;
      const key = keyOf(q);
      if (correct) {
        void recordFirstTryCorrect(key, ageBand);
        return;
      }
      void recordMiss(activity, ageBand, key, q, labelOf(q));
      // Bring it back later this session, unless it's already coming up
      setQueue((prev) => {
        const upcoming = prev.slice(index + 1, index + 1 + RETRY_GAP * 2);
        if (upcoming.some((e) => keyOf(e.q) === key)) return prev;
        const next = [...prev];
        next.splice(Math.min(index + 1 + RETRY_GAP, next.length), 0, { q, kind: 'retry' });
        return next;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, entry, activity, ageBand]
  );

  return useMemo(
    () => ({ current: entry.q, kind: entry.kind, reportAnswer }),
    [entry, reportAnswer]
  );
}

/** Find the correct option's display text in any game's question shape. */
export function correctOptionText(q: unknown): string {
  const obj = q as Record<string, unknown>;
  const list = (obj.options ?? obj.items) as Array<Record<string, unknown>> | undefined;
  const right = list?.find((o) => o.correct);
  return String(right?.label ?? right?.name ?? right?.emoji ?? '');
}
