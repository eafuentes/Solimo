import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { say } from '@/lib/speech';
import type { TicketAward } from '@/lib/tickets';
import { currentGoal } from '@/lib/prizes';

/**
 * "You won tickets!" on the quest-complete screen: each reason pops in
 * (quest, daily treasure, never gave up…), the total counts up, and the
 * jar shows how close the next prize is.
 */
export function TicketReward({ award, onShop }: { award: TicketAward; onShop: () => void }) {
  const { s } = useLayout();
  const [shown, setShown] = useState(0);
  const [count, setCount] = useState(0);
  const pops = useRef(award.lines.map(() => new Animated.Value(0))).current;
  const goal = currentGoal(award.state);
  const before = award.state.balance - award.total;

  useEffect(() => {
    // One reason at a time, then count the total up
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    award.lines.forEach((_, i) => {
      timers.push(
        setTimeout(() => {
          setShown(i + 1);
          Animated.spring(pops[i], { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
        }, 300 + i * 380)
      );
    });
    const startCount = 300 + award.lines.length * 380;
    const steps = Math.min(award.total, 20);
    for (let k = 1; k <= steps; k++) {
      timers.push(setTimeout(() => setCount(Math.round((award.total * k) / steps)), startCount + k * 45));
    }
    // Queued: waits for the celebration line to finish instead of cutting it off
    void say(`You won ${award.total} tickets!`, 'praise', { interrupt: false });
    return () => timers.forEach(clearTimeout);
  }, [award, pops]);

  const balanceNow = before + count;
  const fill = goal ? Math.min(1, balanceNow / goal.cost) : 1;

  return (
    <View style={[styles.card, { padding: s(14), borderRadius: s(22), gap: s(6) }]}>
      <Text style={[styles.title, { fontSize: s(20) }]}>🎟️ You won {count} tickets!</Text>
      {award.lines.slice(0, shown).map((l, i) => (
        <Animated.View
          key={l.label}
          style={[styles.line, { transform: [{ scale: pops[i] }], opacity: pops[i] }]}
        >
          <Text style={{ fontSize: s(18) }}>{l.emoji}</Text>
          <Text style={[styles.lineLabel, { fontSize: s(15) }]}>{l.label}</Text>
          <Text style={[styles.lineAmount, { fontSize: s(15) }]}>+{l.amount}</Text>
        </Animated.View>
      ))}
      {goal && (
        <TouchableOpacity onPress={onShop} activeOpacity={0.85} style={{ marginTop: s(6) }} accessibilityRole="button">
          <Text style={[styles.goalText, { fontSize: s(14) }]}>
            {balanceNow >= goal.cost
              ? `${goal.emoji} You can get the ${goal.name.toLowerCase()}! Tap to shop 🛍️`
              : `${goal.emoji} ${goal.cost - balanceNow} more for the ${goal.name.toLowerCase()}`}
          </Text>
          <View style={[styles.bar, { height: s(12), borderRadius: s(6), marginTop: s(6) }]}>
            <View style={[styles.barFill, { width: `${fill * 100}%`, borderRadius: s(6) }]} />
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFBEB',
    borderWidth: 3,
    borderColor: '#FCD34D',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  title: { fontWeight: '900', color: '#78350F', textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineLabel: { flex: 1, fontWeight: '800', color: '#334155' },
  lineAmount: { fontWeight: '900', color: '#B45309' },
  goalText: { fontWeight: '800', color: '#475569', textAlign: 'center' },
  bar: { backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#F59E0B' },
});
