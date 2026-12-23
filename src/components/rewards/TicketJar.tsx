import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Animated, Easing } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import type { Prize } from '@/lib/prizes';
import { playEffect } from '@/lib/sfx';
import { JarGlass, bumpJar } from './JarGlass';
import { Art } from '@/components/art/StickerArt';

/** The balance this jar last showed, across visits to the home screen */
let lastShown: number | null = null;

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
  // New tickets since the jar was last seen: they rain in and the number counts up
  const [shown, setShown] = useState(() => (lastShown !== null && lastShown < balance ? lastShown : balance));
  const [rain, setRain] = useState<number | null>(null);
  const drops = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
  const bump = useRef(new Animated.Value(0)).current;
  const fill = goal ? Math.min(1, shown / goal.cost) : 1;
  const ready = !!goal && shown >= goal.cost;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const from = lastShown;
    lastShown = balance;
    if (from === null || balance <= from) {
      setShown(balance);
      return;
    }
    // A short shower of tickets, one clink each, then the count rolls up
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const n = Math.min(5, Math.max(2, Math.ceil((balance - from) / 6)));
    setShown(from);
    setRain(Date.now());
    drops.forEach((d) => d.setValue(0));
    for (let i = 0; i < n; i++) {
      timers.push(
        setTimeout(() => {
          Animated.timing(drops[i], { toValue: 1, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
            void playEffect('clink', 0.5);
            bumpJar(bump);
            setShown(Math.round(from + ((balance - from) * (i + 1)) / n));
          });
        }, 450 + i * 260)
      );
    }
    timers.push(setTimeout(() => setRain(null), 450 + n * 260 + 700));
    return () => timers.forEach(clearTimeout);
  }, [balance, drops, bump]);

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
        {/* The jar, with new tickets dropping in from above */}
        <View>
          <JarGlass width={jarW} height={jarH} fill={fill} count={shown} bump={bump} />
          {rain !== null &&
            drops.map((d, i) => (
              <Animated.View
                key={`${rain}-${i}`}
                pointerEvents="none"
                style={[
                  styles.drop,
                  {
                    left: jarW / 2 - s(11) + (i % 2 ? s(6) : -s(6)),
                    opacity: d.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 1, 1, 0] }),
                    transform: [
                      { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [-s(70), jarH * 0.25] }) },
                      { rotate: d.interpolate({ inputRange: [0, 1], outputRange: [`${i % 2 ? -30 : 30}deg`, '0deg'] }) },
                    ],
                  },
                ]}
              >
                <Art emoji="🎟" size={(s(18)) * 1.15} />
              </Animated.View>
            ))}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { fontSize: s(16) }]}>
            {ready ? 'You can get it! 🎉' : 'Ticket jar'}
          </Text>
          {goal ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(4) }}>
                <Art emoji={goal.emoji} size={s(22)} />
                <Text style={[styles.goal, { fontSize: s(14), flexShrink: 1 }]} numberOfLines={1}>
                  {goal.name}
                </Text>
              </View>
              <View style={[styles.bar, { height: s(10), borderRadius: s(5), marginTop: s(6) }]}>
                <View style={[styles.barFill, { width: `${fill * 100}%`, borderRadius: s(5) }]} />
              </View>
              {!ready && (
                <Text style={[styles.need, { fontSize: s(12) }]}>{goal.cost - shown} more 🎟️ to go</Text>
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
  drop: { position: 'absolute', top: 0, zIndex: 5 },
  title: { fontWeight: '900', color: '#1E293B' },
  goal: { fontWeight: '700', color: '#475569', marginTop: 2 },
  need: { fontWeight: '800', color: '#92400E', marginTop: 3 },
  bar: { backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#F59E0B' },
  shop: { backgroundColor: '#8B5CF6', color: '#FFFFFF', fontWeight: '900', overflow: 'hidden' },
});
