/**
 * The game's first question waits for the island landing to finish.
 *
 * A game speaks its question as soon as it mounts, but on arrival the
 * island's color still covers the screen for about a second. Kaiten would
 * be asking about something the child can't see yet. The landing holds
 * this gate while it plays and opens it when the game shows.
 */
const SAFETY_MS = 4000;

let gate: Promise<void> = Promise.resolve();
let release: (() => void) | null = null;

/** Close the gate: the landing is about to play. Opens by itself after a few seconds, just in case. */
export function holdForArrival(): void {
  if (release) return;
  gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  setTimeout(openArrival, SAFETY_MS);
}

/** The game is showing: anything waiting may speak. */
export function openArrival(): void {
  const r = release;
  release = null;
  r?.();
}

/** Resolves once the game is on screen (at once when there's no landing). */
export function arrivalDone(): Promise<void> {
  return gate;
}
