import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop, G } from 'react-native-svg';
import { onTalkingChange } from '@/lib/speech';

/**
 * Brings the explorer painting to life without new art: eyelids that blink,
 * a mouth that moves while the narrator talks, and a big happy face for a
 * right answer. Everything is drawn over the painting in its own pixel
 * coordinates (571×1024), so it lines up at any size.
 */
export type FaceExpression = 'none' | 'happy' | 'wonder';

const ART_W = 571;
const ART_H = 1024;

/** Skin colors sampled around each eye, so the eyelids blend into the face */
const LIDS = [
  { id: 'kl', cx: 254, cy: 304, rx: 26, ry: 18, color: '#cd8461', w: 19, sw: 3 },
  { id: 'kr', cx: 334, cy: 297, rx: 26, ry: 18, color: '#e7a27b', w: 19, sw: 3 },
  { id: 'bl', cx: 194, cy: 441, rx: 14, ry: 10, color: '#e8a98c', w: 10, sw: 2 },
  { id: 'br', cx: 236, cy: 431, rx: 13, ry: 9, color: '#e4a98b', w: 9, sw: 2 },
];
const LASH = '#3a1206';

type Mouth = 'closed' | 'small' | 'wide';

const MOUTHS: Record<Exclude<Mouth, 'closed'>, { lip: string; tongue: string; teeth?: string }> = {
  small: {
    lip: 'M276 347 Q296 353 318 344 Q313 359 297 360 Q281 359 276 347 Z',
    tongue: 'M285 356 Q297 351 309 355 Q304 360 297 360 Q289 360 285 356 Z',
  },
  wide: {
    lip: 'M268 346 Q296 354 325 341 Q318 366 297 367 Q276 366 268 346 Z',
    tongue: 'M281 360 Q297 352 313 359 Q306 367 297 367 Q287 367 281 360 Z',
    teeth: 'M272 347 Q296 353 321 343 L319 348 Q296 357 274 351 Z',
  },
};

export function LivingFace({
  width,
  height,
  top,
  expression = 'none',
}: {
  width: number;
  height: number;
  top: number;
  expression?: FaceExpression;
}) {
  const [kaitenBlink, setKaitenBlink] = useState(false);
  const [buddyBlink, setBuddyBlink] = useState(false);
  const [mouth, setMouth] = useState<Mouth>('closed');

  // Blinks: every few seconds, sometimes twice. Little Buddy keeps their own rhythm.
  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let alive = true;
    const blinker = (set: (v: boolean) => void, min: number, spread: number) => {
      const next = () => {
        if (!alive) return;
        timers.push(
          setTimeout(() => {
            set(true);
            timers.push(setTimeout(() => set(false), 130));
            if (Math.random() < 0.2) {
              timers.push(setTimeout(() => set(true), 280));
              timers.push(setTimeout(() => set(false), 400));
            }
            next();
          }, min + Math.random() * spread)
        );
      };
      next();
    };
    blinker(setKaitenBlink, 2600, 3000);
    blinker(setBuddyBlink, 3400, 3600);
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, []);

  // Talking: the mouth opens and closes in an uneven rhythm, like real speech
  useEffect(() => {
    let flap: ReturnType<typeof setTimeout> | undefined;
    const step = () => {
      const r = Math.random();
      setMouth(r < 0.25 ? 'closed' : r < 0.7 ? 'small' : 'wide');
      flap = setTimeout(step, 90 + Math.random() * 90);
    };
    const off = onTalkingChange((talking) => {
      if (flap) clearTimeout(flap);
      flap = undefined;
      if (talking) step();
      else setMouth('closed');
    });
    return () => {
      off();
      if (flap) clearTimeout(flap);
    };
  }, []);

  const happy = expression === 'happy';
  const shownMouth: Mouth = mouth !== 'closed' ? mouth : happy ? 'wide' : expression === 'wonder' ? 'small' : 'closed';
  // Happy: eyes squeeze into smiling arcs (^ ^)
  const kaitenClosed = kaitenBlink || happy;
  const buddyClosed = buddyBlink || happy;

  return (
    <Svg
      pointerEvents="none"
      width={width}
      height={height}
      viewBox={`0 0 ${ART_W} ${ART_H}`}
      style={[styles.overlay, { top }]}
    >
      <Defs>
        {LIDS.map((l) => (
          <RadialGradient key={l.id} id={`lid-${l.id}`}>
            <Stop offset="0" stopColor={l.color} />
            <Stop offset="0.78" stopColor={l.color} />
            <Stop offset="1" stopColor={l.color} stopOpacity="0" />
          </RadialGradient>
        ))}
      </Defs>
      {LIDS.map((l) => {
        const closed = l.id.startsWith('k') ? kaitenClosed : buddyClosed;
        if (!closed) return null;
        const arc = happy
          ? `M${l.cx - l.w} ${l.cy + 3} Q${l.cx} ${l.cy - l.w * 0.55} ${l.cx + l.w} ${l.cy + 3}`
          : `M${l.cx - l.w} ${l.cy - 2} Q${l.cx} ${l.cy + l.w * 0.6} ${l.cx + l.w} ${l.cy - 3}`;
        return (
          <G key={l.id}>
            <Ellipse cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} fill={`url(#lid-${l.id})`} />
            <Path d={arc} stroke={LASH} strokeWidth={l.sw} fill="none" strokeLinecap="round" />
          </G>
        );
      })}
      {shownMouth !== 'closed' && (
        <G>
          <Path d={MOUTHS[shownMouth].lip} fill="#7a1f1a" stroke="#5a1410" strokeWidth={1.5} />
          <Path d={MOUTHS[shownMouth].tongue} fill="#e2706b" />
          {MOUTHS[shownMouth].teeth && <Path d={MOUTHS[shownMouth].teeth} fill="#FFFFFF" />}
        </G>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0 },
});
