import React, { useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';

export interface DropZoneLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DropZoneProps {
  label: string;
  emoji: string;
  highlight?: boolean;
  onLayout?: (layout: DropZoneLayout) => void;
  zoneId: string;
  onPress?: () => void;
}

export function DropZone({ label, emoji, highlight, onLayout, zoneId, onPress }: DropZoneProps) {
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  const { s, width, height } = useLayout();

  const measureZone = useCallback(() => {
    viewRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        onLayout?.({ x, y, width, height });
      }
    });
  }, [onLayout]);

  // Rotation / fold / Split View can move the zone without resizing it, which
  // would not fire onLayout. Re-measure once the new layout has settled.
  useEffect(() => {
    const t = setTimeout(measureZone, 250);
    return () => clearTimeout(t);
  }, [width, height, measureZone]);

  return (
    <Pressable onPress={onPress} style={styles.pressable} onPressIn={measureZone}>
      <View
        ref={viewRef}
        onLayout={measureZone}
        nativeID={zoneId}
        style={[
          styles.zone,
          { minHeight: s(110) },
          highlight && styles.zoneHighlight,
          highlight && styles.zonePulse,
        ]}
      >
        <Text style={[styles.emoji, { fontSize: s(36) }]}>{emoji}</Text>
        <Text style={[styles.label, { fontSize: s(13) }]}>{label}</Text>
        {highlight ? <Text style={[styles.dropHint, { fontSize: s(10) }]}>DROP HERE</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  zone: {
    flex: 1,
    minHeight: 110,
    borderRadius: 16,
    borderWidth: 4,
    borderStyle: 'dashed',
    borderColor: '#64748B',
    backgroundColor: 'rgba(15, 23, 42, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  zoneHighlight: {
    borderColor: '#FCD34D',
    backgroundColor: 'rgba(252, 211, 77, 0.2)',
    borderStyle: 'solid',
  },
  zonePulse: {
    shadowColor: '#FCD34D',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 6,
  },
  emoji: {
    fontSize: 36,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '900',
    color: '#1E293B',
    textAlign: 'center',
  },
  dropHint: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '900',
    color: '#B45309',
    letterSpacing: 1,
  },
});
