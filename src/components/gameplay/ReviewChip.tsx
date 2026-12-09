import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';

/**
 * Small tag over a question that's coming back for practice. Framed as a
 * friendly challenge ("Remember this one?"), never as "you got this wrong".
 */
export function ReviewChip({ kind }: { kind: 'new' | 'review' | 'retry' }) {
  const { s } = useLayout();
  if (kind === 'new') return null;
  return (
    <View style={[styles.chip, { paddingVertical: s(6), paddingHorizontal: s(14), marginBottom: s(10) }]}>
      <Text style={[styles.text, { fontSize: s(14) }]}>
        {kind === 'review' ? '🧠 Remember this one?' : "🔁 Let's try this one again!"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'center',
    backgroundColor: '#EDE9FE',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#C4B5FD',
  },
  text: { fontWeight: '800', color: '#5B21B6' },
});
