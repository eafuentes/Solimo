import type { DropZoneLayout } from './DropZone';

/**
 * Live registry of the drop zones on screen.
 *
 * Zones measure themselves into here, and every drag re-measures them as it
 * starts. That keeps hit-testing correct after the game has scrolled or the
 * device rotated (a stale position made good drops bounce back), and lets a
 * zone light up while an item hovers over it.
 */
interface Entry {
  measure: () => void;
  setHover: (hover: boolean) => void;
  layout?: DropZoneLayout;
}

const zones = new Map<string, Entry>();
let hovered: string | null = null;

export function registerZone(id: string, entry: Entry): () => void {
  zones.set(id, entry);
  return () => {
    if (zones.get(id) === entry) zones.delete(id);
    if (hovered === id) hovered = null;
  };
}

export function updateZoneLayout(id: string, layout: DropZoneLayout): void {
  const entry = zones.get(id);
  if (entry) entry.layout = layout;
}

/** Re-measure every zone (call when a drag starts) */
export function remeasureZones(): void {
  zones.forEach((z) => z.measure());
}

/** How far outside a zone a drop still counts, so small fingers aren't punished */
const FORGIVENESS = 28;
/** Fallback: snap to the nearest zone center within this distance */
const SNAP_DISTANCE = 110;

export function zoneAt(
  x: number,
  y: number,
  fallback?: Record<string, DropZoneLayout | undefined>
): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const all: Array<[string, DropZoneLayout]> = [];
  zones.forEach((z, id) => z.layout && all.push([id, z.layout]));
  if (all.length === 0 && fallback) {
    Object.entries(fallback).forEach(([id, l]) => l && all.push([id, l]));
  }

  const inside = (l: DropZoneLayout, pad: number) =>
    x >= l.x - pad && x <= l.x + l.width + pad && y >= l.y - pad && y <= l.y + l.height + pad;
  // A direct hit wins; then a near miss; then the nearest zone center
  for (const pad of [0, FORGIVENESS]) {
    const hit = all.find(([, l]) => inside(l, pad));
    if (hit) return hit[0];
  }
  let best: string | null = null;
  let bestDist = SNAP_DISTANCE;
  for (const [id, l] of all) {
    const d = Math.hypot(x - (l.x + l.width / 2), y - (l.y + l.height / 2));
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  return best;
}

export function zoneCenter(id: string): { x: number; y: number } | null {
  const l = zones.get(id)?.layout;
  return l ? { x: l.x + l.width / 2, y: l.y + l.height / 2 } : null;
}

/** Light up the zone under the dragged item. Returns true when a new zone was entered. */
export function setHoverZone(id: string | null): boolean {
  if (id === hovered) return false;
  if (hovered) zones.get(hovered)?.setHover(false);
  hovered = id;
  if (id) zones.get(id)?.setHover(true);
  return id !== null;
}

// ── Zone celebrations ───────────────────────────────────────────

const celebrations = new Map<string, () => void>();

export function registerZoneCelebration(id: string, celebrate: () => void): () => void {
  celebrations.set(id, celebrate);
  return () => {
    if (celebrations.get(id) === celebrate) celebrations.delete(id);
  };
}

/** The zone "gulps" the answer it just received */
export function celebrateZone(id: string): void {
  celebrations.get(id)?.();
}

// ── Tap-to-answer ───────────────────────────────────────────────
// Kids who tap an item and then tap a zone should see the same flight as
// kids who drag, so the tapped item is "armed" until a zone is pressed.

type Fly = (zoneId: string, result: 'correct' | 'wrong') => void;
let armed: { itemId: string; fly: Fly } | null = null;

export function armItem(itemId: string, fly: Fly): void {
  armed = { itemId, fly };
}

export function disarmItem(itemId: string): void {
  if (armed?.itemId === itemId) armed = null;
}

/** A zone was pressed and the game answered: animate the armed item */
export function fireArmed(zoneId: string, result: 'correct' | 'wrong'): void {
  const a = armed;
  armed = null;
  a?.fly(zoneId, result);
}
