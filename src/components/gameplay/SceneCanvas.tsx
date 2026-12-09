import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { useGameScene } from '@/lib/gameScene';

interface SceneCanvasProps {
  title?: string;
  backgroundColor?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

/** In-game playfield panel — arcade / quest board styling */
export function SceneCanvas({
  title,
  backgroundColor = '#E8F4FF',
  children,
  style,
}: SceneCanvasProps) {
  const { s } = useLayout();
  const scene = useGameScene();
  if (scene) {
    // On an island: a soft board in the island's colors, with a chunky edge. No title:
    // Kaiten says what to do, and the scene shows where we are.
    return (
      <View
        style={[
          styles.board,
          { backgroundColor: scene.board.fill, borderColor: scene.board.border, shadowColor: scene.board.shade, borderRadius: s(28) },
          style,
        ]}
      >
        <View style={[styles.boardInner, { minHeight: s(150), padding: s(16) }]}>{children}</View>
      </View>
    );
  }
  return (
    <View style={[styles.outerFrame, style]}>
      {title ? (
        <View style={styles.hudBar}>
          <Text style={[styles.hudLabel, { fontSize: s(10) }]}>QUEST</Text>
          <Text style={[styles.title, { fontSize: s(14) }]}>{title}</Text>
        </View>
      ) : null}
      <View style={[styles.scene, { backgroundColor, minHeight: s(160), padding: s(16) }]}>
        <View style={styles.gridOverlay} pointerEvents="none" />
        <View style={styles.content}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    width: '100%',
    marginBottom: 16,
    borderWidth: 5,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 8,
  },
  boardInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerFrame: {
    width: '100%',
    marginBottom: 14,
    borderRadius: 20,
    borderWidth: 4,
    borderColor: '#1E3A8A',
    backgroundColor: '#1E3A8A',
    padding: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
  },
  hudBar: {
    backgroundColor: '#172554',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  hudLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FCD34D',
    letterSpacing: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
    textAlign: 'center',
  },
  scene: {
    borderRadius: 16,
    padding: 16,
    minHeight: 160,
    overflow: 'hidden',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFill,
    opacity: 0.06,
    borderWidth: 1,
    borderColor: '#1E3A8A',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
