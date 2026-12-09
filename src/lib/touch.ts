/**
 * Where the child last touched the screen, so a reward can fly out of the
 * very spot they tapped (into the progress bar, the jar…).
 */
let last: { x: number; y: number; at: number } | null = null;

export function rememberTouch(x: number, y: number): void {
  last = { x, y, at: Date.now() };
}

/** The last touch, if it was recent enough to still be "this answer" */
export function recentTouch(maxAgeMs = 2500): { x: number; y: number } | null {
  return last && Date.now() - last.at <= maxAgeMs ? { x: last.x, y: last.y } : null;
}
