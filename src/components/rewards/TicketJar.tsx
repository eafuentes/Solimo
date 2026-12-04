import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import type { Prize } from '@/lib/prizes';

/**
 * The ticket jar: how many tickets the child has, and the prize they're
 * saving for, with a jar that visibly fills up. A goal you can see is what
 * keeps a child coming back for "just one more quest".
 */
export function TicketJar({
  balance,
  goal,
  onPress,
}: {
  balance: number;
  goal?: Prize;
  onPress: () => void;
}) {
  const { s } = useLayout();
  const fill = goal ? Math.min(1, balance / goal.cost) : 1;
  const ready = !!goal && balance >= goal.cost;
  const level = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(level, { toValue: fill, friction: 7, useNativeDriver: false }).start();
  }, [fill, level]);

  useEffect(() => {
    if (!ready) {
      pulse.setValue(1);
      return;
    }
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, [ready, pulse]);

  const jarW = s(58);
  const jarH = s(70);

  return (
    <Animated.View style={{ width: '100%', maxWidth: 420, transform: [{ scale: pulse }] }}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`${balance} tickets. ${goal ? `Saving for ${goal.name}.` : ''} Open the shop`}
        style={[styles.card, ready && styles.cardReady, { padding: s(12), borderRadius: s(22), gap: s(12) }]}
      >
        {/* The jar */}
        <View style={{ alignItems: 'center' }}>
          <View style={[styles.lid, { width: jarW * 0.7, height: s(8), borderRadius: s(3) }]} />
          <View style={[styles.jar, { width: jarW, height: jarH, borderRadius: s(16) }]}>
            <Animated.View
              style={[
                styles.jarFill,
                { height: level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
              ]}
            />
            <Text style={[styles.jarCount, { fontSize: s(17) }]}>{balance}</Text>
            <Text style={{ fontSize: s(14) }}>🎟️</Text>
          </View>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { fontSize: s(16) }]}>
            {ready ? 'You can get it! 🎉' : 'Ticket jar'}
          </Text>
          {goal ? (
            <>
              <Text style={[styles.goal, { fontSize: s(14) }]} numberOfLines={1}>
                {goal.emoji} {goal.name}
              </Text>
              <View style={[styles.bar, { height: s(10), borderRadius: s(5), marginTop: s(6) }]}>
                <View style={[styles.barFill, { width: `${fill * 100}%`, borderRadius: s(5) }]} />
              </View>
              {!ready && (
                <Text style={[styles.need, { fontSize: s(12) }]}>{goal.cost - balance} more 🎟️ to go</Text>
              )}
            </>
          ) : (
            <Text style={[styles.goal, { fontSize: s(14) }]}>You got every prize! 🏆</Text>
          )}
        </View>
        <Text style={[styles.shop, { fontSize: s(14), paddingVertical: s(8), paddingHorizontal: s(10), borderRadius: s(14) }]}>
          🛍️ Shop
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FCD34D',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardReady: { borderColor: '#22C55E', backgroundColor: '#F0FDF4' },
  lid: { backgroundColor: '#B45309' },
  jar: {
    borderWidth: 3,
    borderColor: '#93C5FD',
    backgroundColor: 'rgba(219, 234, 254, 0.6)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jarFill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FCD34D' },
  jarCount: { fontWeight: '900', color: '#78350F' },
  title: { fontWeight: '900', color: '#1E293B' },
  goal: { fontWeight: '700', color: '#475569', marginTop: 2 },
  need: { fontWeight: '800', color: '#92400E', marginTop: 3 },
  bar: { backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#F59E0B' },
  shop: { backgroundColor: '#8B5CF6', color: '#FFFFFF', fontWeight: '900', overflow: 'hidden' },
});
