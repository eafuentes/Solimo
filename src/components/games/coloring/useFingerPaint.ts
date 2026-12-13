import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import type { Picture, Region } from './pictures';
import type { PaintStroke } from './parts';
import { paintMapFor } from './geometry';

/** Brush width (picture units; the picture is 300 wide): wider on big parts like the sky */
const brushFor = (samples: number) => Math.max(22, Math.min(40, Math.sqrt(samples * 16) / 5));
/** Painted this much of a part, it fills in by itself (a big part asks for less) */
const doneWhilePainting = (samples: number) => (samples > 1200 ? 0.45 : samples < 150 ? 0.5 : 0.6);
/** ...or this much when the finger lifts (little ones stop early; small
 *  parts made of pieces, like petals, need less of each piece) */
const doneOnLift = (samples: number) => (samples > 1200 ? 0.3 : samples < 150 ? 0.25 : 0.4);

interface Options {
  picture: Picture;
  /** Width the picture is drawn at, in points */
  canvasW: number;
  /** A finger lands on a part: the color to paint it with, or null if it may not be painted */
  begin: (r: Region) => Promise<string | null> | string | null;
  /** The part is painted enough: fill it all in with this color */
  complete: (r: Region, color: string) => void;
}

/**
 * Finger painting, kept inside the lines: the paint stays in the part the
 * finger started on, and once most of the part is covered it fills in.
 * Wrap the PictureArt in a GestureDetector with `gesture`, and pass it `strokes`.
 */
export function useFingerPaint({ picture, canvasW, begin, complete }: Options) {
  const paintMap = useMemo(() => paintMapFor(picture), [picture]);
  const regionsById = useMemo(() => Object.fromEntries(picture.regions.map((r) => [r.id, r])), [picture]);
  const [strokes, setStrokes] = useState<PaintStroke[]>([]);

  // Paint so far on each part, by color (a new color starts over)
  const coverage = useRef<Record<string, { color: string; covered: Set<number> }>>({});
  // The stroke being painted: which part, which grid samples it has covered
  const paint = useRef<{
    region: Region;
    color: string;
    key: number;
    pts: string[];
    covered: Set<number>;
    width: number;
    done: boolean;
  } | null>(null);
  const frame = useRef<number | null>(null);
  const strokeKey = useRef(0);

  // Latest callbacks and size, read from the gesture without re-creating it
  const live = useRef({ begin, complete, canvasW });
  live.current = { begin, complete, canvasW };

  /** Wipe the paint (all of it, or one part's) */
  const clearStrokes = useCallback((regionId?: string) => {
    if (regionId) {
      setStrokes((all) => all.filter((st) => st.region !== regionId));
      delete coverage.current[regionId];
    } else {
      setStrokes([]);
      coverage.current = {};
    }
  }, []);

  useEffect(() => {
    clearStrokes();
    paint.current = null;
  }, [picture.id, clearStrokes]);

  useEffect(
    () => () => {
      if (frame.current != null) cancelAnimationFrame(frame.current);
    },
    []
  );

  const flushStroke = useCallback(() => {
    frame.current = null;
    const p = paint.current;
    if (!p) return;
    const d = p.pts.length === 1 ? `${p.pts[0]} l0.1 0` : p.pts.join(' ');
    setStrokes((all) => [
      ...all.filter((st) => st.key !== p.key),
      { key: p.key, region: p.region.id, color: p.color, d, width: p.width },
    ]);
  }, []);

  const fill = useCallback(
    (r: Region, color: string) => {
      clearStrokes(r.id);
      live.current.complete(r, color);
    },
    [clearStrokes]
  );

  const dab = useCallback(
    (px: number, py: number, first: boolean) => {
      const p = paint.current;
      if (!p || p.done) return;
      p.pts.push(`${first ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`);
      const samples = paintMap.samples[p.region.id];
      const r2 = (p.width / 2) * (p.width / 2);
      for (let k = 0; k < samples.length; k++) {
        const dx = samples[k][0] - px;
        const dy = samples[k][1] - py;
        if (dx * dx + dy * dy <= r2) p.covered.add(k);
      }
      if (frame.current == null) frame.current = requestAnimationFrame(flushStroke);
      if (p.covered.size >= samples.length * doneWhilePainting(samples.length)) {
        p.done = true;
        fill(p.region, p.color);
      }
    },
    [paintMap, flushStroke, fill]
  );

  const toPicture = (x: number, y: number) => {
    const k = 300 / live.current.canvasW;
    return [x * k, y * k] as const;
  };

  // Each touch gets a number, so a slow "may I paint here?" answer for an
  // old touch never starts painting after the finger has already lifted
  const touch = useRef(0);

  const fingerDown = useCallback(
    async (x: number, y: number) => {
      const id = ++touch.current;
      paint.current = null;
      const [px, py] = toPicture(x, y);
      const regionId = paintMap.regionAt(px, py);
      const r = regionId ? regionsById[regionId] : null;
      if (!r) return;
      const color = await live.current.begin(r);
      if (!color || id !== touch.current) return;
      const prev = coverage.current[r.id];
      const covered = prev && prev.color === color ? prev.covered : new Set<number>();
      coverage.current[r.id] = { color, covered };
      const width = brushFor(paintMap.samples[r.id].length);
      paint.current = { region: r, color, key: ++strokeKey.current, pts: [], covered, width, done: false };
      dab(px, py, true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paintMap, regionsById, dab]
  );

  const fingerMove = useCallback(
    (x: number, y: number) => {
      if (!paint.current) return;
      const [px, py] = toPicture(x, y);
      dab(px, py, false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dab]
  );

  const fingerUp = useCallback(() => {
    touch.current++;
    const p = paint.current;
    paint.current = null;
    if (!p || p.done) return;
    const n = paintMap.samples[p.region.id].length;
    if (p.covered.size >= n * doneOnLift(n)) {
      p.done = true;
      fill(p.region, p.color);
    }
  }, [paintMap, fill]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .maxPointers(1)
        .onBegin((e) => void fingerDown(e.x, e.y))
        .onUpdate((e) => fingerMove(e.x, e.y))
        .onFinalize(() => fingerUp()),
    [fingerDown, fingerMove, fingerUp]
  );

  return { gesture, strokes, clearStrokes };
}
