import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Animated, Easing, TouchableOpacity, type LayoutRectangle } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { say } from '@/lib/speech';
import { playEffect } from '@/lib/sfx';
import type { TicketAward } from '@/lib/tickets';
import { currentGoal } from '@/lib/prizes';
import { JarGlass, bumpJar } from './JarGlass';
import { Art } from '@/components/art/StickerArt';

/** Time between reasons: long enough to watch each ticket land */
const STEP_MS = 750;
const FLIGHT_MS = 560;

/**
 * "You won tickets!" on the quest-complete screen. Each reason pops in
 * (quest, daily treasure, never gave up…), and its ticket flies across into
 * the jar with a clink. The jar fills toward the prize the child is saving for.
 */
export function TicketReward({ award, onShop }: { award: TicketAward; onShop: () => void }) {
  const { s } = useLayout();
  const [count, setCount] = useState(0);
  const pops = useRef(award.lines.map(() => new Animated.Value(0))).current;
  const flights = useRef(award.lines.map(() => new Animated.Value(0))).current;
  const [flying, setFlying] = useState<number[]>([]);
  const bump = useRef(new Animated.Value(0)).current;
  const goal = currentGoal(award.state);
  const before = award.state.balance - award.total;

  // Where things are, so each ticket knows its way to the jar
  const column = useRef<LayoutRectangle | null>(null);
  const jar = useRef<LayoutRectangle | null>(null);
  const lineBoxes = useRef<Array<LayoutRectangle | null>>([]);

  useEffect(() => {
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    let total = 0;
    const countTo = (from: number, to: number) => {
      const steps = Math.min(to - from, 8);
      for (let k = 1; k <= steps; k++) {
        timers.push(setTimeout(() => setCount(Math.round(from + ((to - from) * k) / steps)), k * 35));
      }
    };
    award.lines.forEach((line, i) => {
      const at = 300 + i * STEP_MS;
      timers.push(
        setTimeout(() => {
          Animated.spring(pops[i], { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
        }, at)
      );
      // Then its ticket flies to the jar
      timers.push(
        setTimeout(() => {
          setFlying((f) => [...f, i]);
          Animated.timing(flights[i], {
            toValue: 1,
            duration: FLIGHT_MS,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }).start(() => {
            setFlying((f) => f.filter((x) => x !== i));
            void playEffect('clink', 0.6);
            bumpJar(bump);
            const from = total;
            total += line.amount;
            countTo(from, total);
          });
        }, at + 180)
      );
    });
    // Queued: waits for the celebration line to finish instead of cutting it off
    void say(`You won ${award.total} tickets!`, 'praise', { interrupt: false });
    return () => timers.forEach(clearTimeout);
  }, [award, pops, flights, bump]);

  const balanceNow = before + count;
  const fill = goal ? Math.min(1, balanceNow / goal.cost) : 1;
  const jarW = s(64);
  const jarH = s(76);

  const flyer = (i: number) => {
    const c = column.current;
    const l = lineBoxes.current[i];
    const j = jar.current;
    if (!c || !l || !j) return null;
    const size = s(22);
    // Start on the line's "+N", end in the mouth of the jar
    const x0 = c.x + c.width - size * 1.6;
    const y0 = c.y + l.y + l.height / 2 - size * 0.6;
    const x1 = j.x + j.width / 2 - size / 2;
    const y1 = j.y + j.height * 0.35 - size * 0.6;
    const t = flights[i];
    return (
      <Animated.View
        key={`fly-${i}`}
        pointerEvents="none"
        style={[
          styles.flyer,
          {
            left: x0,
            top: y0,
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, x1 - x0] }) },
              // Up in an arc, then down into the jar
              {
                translateY: t.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, Math.min(0, y1 - y0) - s(40), y1 - y0],
                }),
              },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '340deg'] }) },
              { scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.4, 0.7] }) },
            ],
          },
        ]}
      >
        <Art emoji="🎟" size={(size) * 1.15} />
      </Animated.View>
    );
  };

  return (
    <View style={[styles.card, { padding: s(14), borderRadius: s(22), gap: s(6) }]}>
      <Text style={[styles.title, { fontSize: s(20) }]}>{count > 0 ? `🎟️ You won ${count} tickets!` : '🎟️ Tickets!'}</Text>
      <View style={[styles.row, { gap: s(12) }]}>
        <View style={{ flex: 1, gap: s(6) }} onLayout={(e) => (column.current = e.nativeEvent.layout)}>
          {/* All lines are laid out from the start (invisible), so nothing jumps as they pop in */}
          {award.lines.map((l, i) => (
            <Animated.View
              key={l.label}
              onLayout={(e) => (lineBoxes.current[i] = e.nativeEvent.layout)}
              style={[styles.line, { transform: [{ scale: pops[i] }], opacity: pops[i] }]}
            >
              <Text style={{ fontSize: s(18) }}>{l.emoji}</Text>
              <Text style={[styles.lineLabel, { fontSize: s(15) }]}>{l.label}</Text>
              <Text style={[styles.lineAmount, { fontSize: s(15) }]}>+{l.amount}</Text>
            </Animated.View>
          ))}
        </View>
        <View onLayout={(e) => (jar.current = e.nativeEvent.layout)}>
          <JarGlass width={jarW} height={jarH} fill={fill} count={balanceNow} bump={bump} />
        </View>
        {flying.map(flyer)}
      </View>
      {goal && (
        <TouchableOpacity onPress={onShop} activeOpacity={0.85} style={{ marginTop: s(6) }} accessibilityRole="button">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: s(4) }}>
            <Art emoji={goal.emoji} size={s(22)} />
            <Text style={[styles.goalText, { fontSize: s(14), flexShrink: 1 }]}>
              {balanceNow >= goal.cost
                ? `You can get the ${goal.name.toLowerCase()}! Tap to shop 🛍️`
                : `${goal.cost - balanceNow} more for the ${goal.name.toLowerCase()}`}
            </Text>
          </View>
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
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineLabel: { flex: 1, fontWeight: '800', color: '#334155' },
  lineAmount: { fontWeight: '900', color: '#B45309' },
  flyer: { position: 'absolute', zIndex: 10 },
  goalText: { fontWeight: '800', color: '#475569', textAlign: 'center' },
  bar: { backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#F59E0B' },
});
