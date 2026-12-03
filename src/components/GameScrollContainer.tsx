import React from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { useLayout } from '@/lib/layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
 */
export function GameScrollContainer({ children, backgroundColor = '#FFF9E6' }: Props) {
  const insets = useSafeAreaInsets();
  const { gutter, contentMaxWidth } = useLayout();

  return (
    <View style={[styles.gameShell, { backgroundColor }]}>
      <View style={styles.gameShellTopBand} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + 24,
            paddingLeft: Math.max(gutter, insets.left),
            paddingRight: Math.max(gutter, insets.right),
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.inner, { maxWidth: contentMaxWidth }]}>{children}</View>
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
    paddingTop: 16,
  },
  inner: {
    width: '100%',
    alignItems: 'center',
  },
});
