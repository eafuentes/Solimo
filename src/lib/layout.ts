import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Responsive layout system.
 *
 * Every screen sizes itself from the *current window*, not the device, so
 * the same rules cover iPhone, iPad (full screen, Split View, Slide Over)
 * and foldable phones, which change width when they fold or unfold.
 *
 * - compact: phones, folded foldables, narrow iPad split views  (< 600pt)
 * - regular: unfolded foldables, iPad mini / iPad portrait      (600–899pt)
 * - wide:    iPad landscape and large iPads                     (≥ 900pt)
 */
export type SizeClass = 'compact' | 'regular' | 'wide';

export interface Layout {
  width: number;
  height: number;
  sizeClass: SizeClass;
  isLandscape: boolean;
  /** Use a side-by-side layout (enough width for two columns). */
  twoColumn: boolean;
  /** UI scale relative to a 390pt-wide phone. Clamped 0.9–1.5. */
  scale: number;
  /** Horizontal page padding. */
  gutter: number;
  /** Max width for single-column reading/game content. */
  contentMaxWidth: number;
  /** Scale a size (font, icon, touch target) and round to whole points. */
  s: (size: number) => number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function computeLayout(width: number, height: number): Layout {
  const sizeClass: SizeClass = width >= 900 ? 'wide' : width >= 600 ? 'regular' : 'compact';
  const isLandscape = width > height;
  // Scale from width, but never beyond what the height can hold: a landscape
  // iPad is very wide yet only ~1000pt tall, and games need vertical room.
  const scale = clamp(Math.min(width / 390, height / 700), 0.9, 1.5);
  const gutter = sizeClass === 'compact' ? 20 : sizeClass === 'regular' ? 32 : 40;
  const twoColumn = sizeClass === 'wide' || (sizeClass === 'regular' && isLandscape);
  const contentMaxWidth = sizeClass === 'compact' ? width : sizeClass === 'regular' ? 640 : 760;

  return {
    width,
    height,
    sizeClass,
    isLandscape,
    twoColumn,
    scale,
    gutter,
    contentMaxWidth,
    s: (size: number) => Math.round(size * scale),
  };
}

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return useMemo(() => computeLayout(width, height), [width, height]);
}
