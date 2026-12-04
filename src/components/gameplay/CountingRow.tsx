import React, { useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Animated, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { speak } from '@/lib/speech';

/** Split a string of emoji into whole pictures (handles ❤️, 👍🏽, 👨‍👩‍👧 and similar) */
export function splitEmoji(text: string): string[] {
  const out: string[] = [];
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const cp = chars[i].codePointAt(0) ?? 0;
    const joinsPrevious =
      out.length > 0 &&
      (cp === 0xfe0f || cp === 0x20e3 || (cp >= 0x1f3fb && cp <= 0x1f3ff) || cp === 0x200d || chars[i - 1] === '‍');
    if (joinsPrevious) out[out.length - 1] += chars[i];
    else if (chars[i].trim()) out.push(chars[i]);
  }
  return out;
}

/**
 * Objects a child can count by touching them, one at a time.
 *
 * Each tap gives the object a number, a bounce, and the voice counts along
 * ("one… two… three…"), the way a grown-up counts with a child. The last
 * number said is how many there are: that's the idea being learned.
 */
export function CountingRow({ visual }: { visual: string }) {
  const { s } = useLayout();
  const items = useMemo(() => splitEmoji(visual), [visual]);
  const [order, setOrder] = useState<Record<number, number>>({});
  const bounces = useRef(items.map(() => new Animated.Value(1))).current;
  const counted = Object.keys(order).length;

  const tap = (i: number) => {
    if (order[i]) {
      // Already counted: just a little wiggle, no number change
      Animated.sequence([
        Animated.timing(bounces[i], { toValue: 1.08, duration: 80, useNativeDriver: true }),
        Animated.timing(bounces[i], { toValue: 1, duration: 80, useNativeDriver: true }),
      ]).start();
      return;
    }
    const n = counted + 1;
    setOrder((o) => ({ ...o, [i]: n }));
    Animated.sequence([
      Animated.timing(bounces[i], { toValue: 1.3, duration: 110, useNativeDriver: true }),
      Animated.spring(bounces[i], { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
    ]).start();
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Speech.stop();
    speak(String(n), { language: 'en', rate: 0.95, pitch: 1.25 });
  };

  const size = s(items.length > 8 ? 40 : 48);
  return (
    <View style={styles.wrap}>
      <View style={[styles.row, { columnGap: s(12), rowGap: s(6) }]}>
        {items.map((e, i) => (
          <Pressable
            key={i}
            onPress={() => tap(i)}
            accessibilityRole="button"
            accessibilityLabel={order[i] ? `Counted ${order[i]}` : 'Tap to count'}
            hitSlop={6}
          >
            <Animated.View style={{ transform: [{ scale: bounces[i] }], opacity: order[i] ? 1 : 0.95 }}>
              <Text style={{ fontSize: size, lineHeight: size * 1.25 }}>{e}</Text>
              {order[i] ? (
                <View style={[styles.badge, { minWidth: s(22), height: s(22), borderRadius: s(11) }]}>
                  <Text style={[styles.badgeText, { fontSize: s(13) }]}>{order[i]}</Text>
                </View>
              ) : null}
            </Animated.View>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.hint, { fontSize: s(12) }]}>
        {counted === 0 ? '👆 Tap each one to count!' : counted < items.length ? `Counting… ${counted}` : `✋ ${counted}!`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: { color: '#FFFFFF', fontWeight: '900' },
  hint: { marginTop: 6, color: '#475569', fontWeight: '800' },
});
