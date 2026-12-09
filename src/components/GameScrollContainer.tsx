import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { useLayout } from '@/lib/layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGameScene } from '@/lib/gameScene';
import { GameFitContext } from '@/lib/gameFit';
import type { Layout } from '@/lib/layout';

interface Props {
  children: React.ReactNode;
  backgroundColor?: string;
  /** Let the game grow to fill a big screen (off for games that size themselves). */
  grow?: boolean;
}

/**
 * Shared responsive container for all game screens.
 *
 * Fixes iPad layout issues:
 * - ScrollView prevents content cropping when it overflows (iPad, split-view)
 * - maxWidth (from useLayout) keeps content readable on iPad, while the
 *   shared game pieces scale up so it still fills the screen
 * - Centers content when it fits, scrolls when it doesn't
 * - Handles bottom safe area (top is handled by activity.tsx)
 * - Never makes a child scroll to find the question or the answers: when
 *   the game is a little taller than the screen, it shrinks to fit (down
 *   to 75%); only beyond that does it scroll.
 */
const MIN_FIT = 0.75;
/** Most a game grows on a big screen (an iPad), so tiles stay finger-sized. */
const MAX_GROW = 1.35;
const PAD_TOP = 16;
const PAD_BOTTOM = 24;

/**
 * On a tall screen with room to spare (an iPad) the game grows, so the cards
 * and answers fill it instead of leaving the bottom third empty. It depends
 * only on the screen, never the content: the game is laid out narrower by
 * the same factor, and a content-driven value would re-wrap the text and
 * change its own height. Only the shrink-to-fit follows the content.
 */
export function gameGrow({ sizeClass, height }: Layout): number {
  if (sizeClass === 'compact') return 1;
  return Math.min(MAX_GROW, Math.max(1, (height - 110) / 760));
}

/** The width a game is laid out in, before it grows (for a row that must fit). */
export function gameLayoutWidth(layout: Layout): number {
  return Math.min(layout.contentMaxWidth, (layout.width - layout.gutter * 2) / gameGrow(layout));
}

export function GameScrollContainer({ children, backgroundColor = '#FFF9E6', grow: canGrow = true }: Props) {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { gutter, contentMaxWidth } = layout;
  const scene = useGameScene();
  const [viewH, setViewH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const room = viewH - PAD_TOP - PAD_BOTTOM - insets.bottom;
  const grow = canGrow ? gameGrow(layout) : 1;
  // A wide screen (an iPad on its side) is short but has width to spare: the
  // game keeps its max width, so it can grow to fill the height without
  // re-wrapping, and here the growth may follow the content.
  const roomy = canGrow && layout.width - gutter * 2 >= contentMaxWidth * MAX_GROW;
  const most = roomy ? MAX_GROW : grow;
  const fit = viewH > 0 && contentH > 0 ? Math.max(MIN_FIT, Math.min(most, room / contentH)) : 1;

  return (
    // On an island the scene shows through; elsewhere the plain background
    <View style={[styles.gameShell, { backgroundColor: scene ? 'transparent' : backgroundColor }]}>
      {!scene && <View style={styles.gameShellTopBand} />}
      <ScrollView
        style={styles.scroll}
        onLayout={(e) => setViewH(Math.round(e.nativeEvent.layout.height))}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + PAD_BOTTOM,
            paddingLeft: Math.max(gutter, insets.left),
            paddingRight: Math.max(gutter, insets.right),
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          onLayout={(e) => setContentH(Math.round(e.nativeEvent.layout.height))}
          style={[
            styles.inner,
            // Laid out narrower by the growth, so once scaled up it is full width
            { maxWidth: contentMaxWidth, width: grow > 1 ? `${100 / grow}%` : '100%' },
            // Layout height is unchanged by the scale: move the edges to match
            fit !== 1 && { transform: [{ scale: fit }], marginVertical: (-contentH * (1 - fit)) / 2 },
          ]}
        >
          <GameFitContext.Provider value={fit}>{children}</GameFitContext.Provider>
        </View>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  gameShell: {
    flex: 1,
  },
  gameShellTopBand: {
    height: 6,
    backgroundColor: '#1E3A8A',
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: PAD_TOP,
  },
  inner: {
    width: '100%',
    alignItems: 'center',
  },
});
