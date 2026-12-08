import React, { useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { useLayout } from '@/lib/layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGameScene } from '@/lib/gameScene';
import { GameFitContext } from '@/lib/gameFit';

interface Props {
  children: React.ReactNode;
  backgroundColor?: string;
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
const PAD_TOP = 16;
const PAD_BOTTOM = 24;

export function GameScrollContainer({ children, backgroundColor = '#FFF9E6' }: Props) {
  const insets = useSafeAreaInsets();
  const { gutter, contentMaxWidth } = useLayout();
  const scene = useGameScene();
  const [viewH, setViewH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const room = viewH - PAD_TOP - PAD_BOTTOM - insets.bottom;
  const fit = viewH > 0 && contentH > room ? Math.max(MIN_FIT, room / contentH) : 1;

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
            { maxWidth: contentMaxWidth },
            // Layout height is unchanged by the scale: pull the edges in to match
            fit < 1 && { transform: [{ scale: fit }], marginVertical: (-contentH * (1 - fit)) / 2 },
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
