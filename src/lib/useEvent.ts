import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A callback that never changes identity but always runs the latest code.
 * Lets memoized children (the meadow's scenery) skip re-rendering when the
 * parent re-renders for something small (a footprint, a sparkle).
 */
export function useEvent<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}
