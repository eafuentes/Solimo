import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Animated, Platform, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { say, stopSpeaking } from '@/lib/speech';
import { playCorrectSfx } from '@/lib/sfx';
import { buyPrize, getTickets, setGoal, type TicketState } from '@/lib/tickets';
import { PRIZES, currentGoal, type Prize } from '@/lib/prizes';

/**
 * The Explorer Shop: spend tickets on prizes that come to live on the map.
 *
 * Kid-safe by design: no real money anywhere, buying takes two taps (no
 * accidental spending), and a prize that's too expensive can be picked as
 * the goal the ticket jar saves for.
 */
export default function ShopScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const [state, setState] = useState<TicketState | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [bought, setBought] = useState<Prize | null>(null);
  const welcomed = useRef(false);

  useFocusEffect(
    useCallback(() => {
      getTickets().then(setState);
      return () => stopSpeaking();
    }, [])
  );

  useEffect(() => {
    if (!state || welcomed.current) return;
    welcomed.current = true;
    void say(`Welcome to the explorer shop! You have ${state.balance} tickets.`, 'chat');
  }, [state]);

  // A "Yes, get it!" left alone goes back to normal
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(null), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  if (!state) return <View style={styles.container} />;

  const goal = currentGoal(state);
  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  const columns = layout.sizeClass === 'wide' ? 4 : layout.sizeClass === 'regular' ? 3 : 2;
  const gap = s(14);
  const gridWidth = Math.min(layout.width - sidePad * 2, 1100);
  const cardWidth = Math.floor((gridWidth - gap * (columns - 1)) / columns);

  const press = async (p: Prize) => {
    if (state.owned.includes(p.id)) {
      void say(`The ${p.name.toLowerCase()} is on your island!`, 'chat');
      return;
    }
    if (state.balance < p.cost) {
      const next = await setGoal(p.id);
      setState(next);
      void say(
        `Saving for the ${p.name.toLowerCase()}! You need ${p.cost - state.balance} more tickets. Play a quest to win more!`,
        'gentle'
      );
      return;
    }
    if (confirming !== p.id) {
      setConfirming(p.id);
      void say(`Get the ${p.name.toLowerCase()} for ${p.cost} tickets? Tap again!`, 'chat');
      return;
    }
    const next = await buyPrize(p.id, p.cost);
    setConfirming(null);
    if (!next) return;
    setState(next);
    setBought(p);
    void playCorrectSfx();
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void say(`Hooray! The ${p.name.toLowerCase()} is yours! It's on your island now!`, 'praise');
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, { paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.roundButton, { width: s(44), height: s(44), borderRadius: s(22) }]}
          accessibilityRole="button"
          accessibilityLabel="Back to the map"
        >
          <Text style={{ fontSize: s(24), fontWeight: '700' }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { fontSize: s(26) }]}>🛍️ Explorer Shop</Text>
          <Text style={[styles.subtitle, { fontSize: s(14) }]}>Prizes live on your island!</Text>
        </View>
        <View style={[styles.balance, { paddingVertical: s(6), paddingHorizontal: s(12), borderRadius: s(16) }]}>
          <Text style={[styles.balanceText, { fontSize: s(18) }]}>🎟️ {state.balance}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: sidePad, paddingBottom: insets.bottom + 32, alignItems: 'center' }}
        showsVerticalScrollIndicator={false}
      >
        {goal && (
          <View style={[styles.goalCard, { width: gridWidth, padding: s(14), borderRadius: s(20), marginBottom: gap }]}>
            <Text style={{ fontSize: s(40) }}>{goal.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.goalTitle, { fontSize: s(16) }]}>
                {state.balance >= goal.cost ? `You can get the ${goal.name.toLowerCase()}!` : `Saving for: ${goal.name}`}
              </Text>
              <View style={[styles.bar, { height: s(12), borderRadius: s(6), marginTop: s(6) }]}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.min(1, state.balance / goal.cost) * 100}%`, borderRadius: s(6) },
                  ]}
                />
              </View>
              <Text style={[styles.goalSub, { fontSize: s(13) }]}>
                🎟️ {Math.min(state.balance, goal.cost)} / {goal.cost}
              </Text>
            </View>
          </View>
        )}

        <View style={[styles.grid, { width: gridWidth, gap }]}>
          {PRIZES.map((p, i) => (
            <PrizeCard
              key={p.id}
              prize={p}
              index={i}
              width={cardWidth}
              owned={state.owned.includes(p.id)}
              affordable={state.balance >= p.cost}
              isGoal={goal?.id === p.id}
              confirming={confirming === p.id}
              need={p.cost - state.balance}
              onPress={() => void press(p)}
            />
          ))}
        </View>
      </ScrollView>

      {bought && (
        <BoughtOverlay
          prize={bought}
          onMap={() => {
            stopSpeaking();
            router.back();
          }}
          onClose={() => setBought(null)}
        />
      )}
    </View>
  );
}

function PrizeCard({
  prize,
  index,
  width,
  owned,
  affordable,
  isGoal,
  confirming,
  need,
  onPress,
}: {
  prize: Prize;
  index: number;
  width: number;
  owned: boolean;
  affordable: boolean;
  isGoal: boolean;
  confirming: boolean;
  need: number;
  onPress: () => void;
}) {
  const { s } = useLayout();
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(
      Animated.sequence([
        Animated.delay((index % 4) * 200),
        Animated.timing(bob, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, [bob, index]);

  const label = owned
    ? '✅ On your island'
    : confirming
      ? '🎉 Yes, get it!'
      : affordable
        ? `Get it! 🎟️ ${prize.cost}`
        : isGoal
          ? `🎯 ${need} more`
          : `⭐ Save · 🎟️ ${prize.cost}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${prize.name}, ${prize.cost} tickets. ${label}`}
      style={[
        styles.card,
        owned && styles.cardOwned,
        isGoal && !owned && styles.cardGoal,
        { width, padding: s(12), borderRadius: s(20) },
      ]}
    >
      <Animated.Text
        style={{
          fontSize: s(54),
          lineHeight: s(66),
          opacity: affordable || owned ? 1 : 0.55,
          transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -s(5)] }) }],
        }}
      >
        {prize.emoji}
      </Animated.Text>
      <Text style={[styles.cardTitle, { fontSize: s(15) }]} numberOfLines={1}>
        {prize.name}
      </Text>
      <Text style={[styles.cardBlurb, { fontSize: s(12) }]} numberOfLines={2}>
        {prize.blurb}
      </Text>
      <View
        style={[
          styles.cta,
          owned ? styles.ctaOwned : confirming ? styles.ctaConfirm : affordable ? styles.ctaBuy : styles.ctaSave,
          { paddingVertical: s(8), borderRadius: s(14), marginTop: s(8) },
        ]}
      >
        <Text style={[styles.ctaText, !affordable && !owned && !confirming && styles.ctaTextDark, { fontSize: s(13) }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function BoughtOverlay({ prize, onMap, onClose }: { prize: Prize; onMap: () => void; onClose: () => void }) {
  const { s } = useLayout();
  const pop = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }),
      Animated.timing(spin, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]).start();
  }, [pop, spin]);
  const sparkles = useMemo(() => ['✨', '🎉', '⭐', '🎟️', '✨', '🎊', '⭐', '✨'], []);
  return (
    <View style={styles.overlay}>
      {sparkles.map((e, i) => {
        const a = (i / sparkles.length) * Math.PI * 2;
        return (
          <Animated.Text
            key={i}
            style={{
              position: 'absolute',
              fontSize: s(28),
              opacity: pop,
              transform: [
                { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * s(150)] }) },
                { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * s(150) - s(40)] }) },
              ],
            }}
          >
            {e}
          </Animated.Text>
        );
      })}
      <Animated.Text
        style={{
          fontSize: s(120),
          lineHeight: s(140),
          transform: [
            { scale: pop },
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) },
          ],
        }}
      >
        {prize.emoji}
      </Animated.Text>
      <Text style={[styles.boughtTitle, { fontSize: s(30) }]}>It's yours! 🎉</Text>
      <Text style={[styles.boughtSub, { fontSize: s(17) }]}>The {prize.name.toLowerCase()} is on your island now.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: s(12), marginTop: s(20) }}>
        <TouchableOpacity onPress={onClose} style={[styles.secondaryBtn, { paddingVertical: s(12), paddingHorizontal: s(18), borderRadius: s(22) }]}>
          <Text style={[styles.secondaryBtnText, { fontSize: s(16) }]}>🛍️ Keep shopping</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onMap} style={[styles.primaryBtn, { paddingVertical: s(12), paddingHorizontal: s(18), borderRadius: s(22) }]}>
          <Text style={[styles.primaryBtnText, { fontSize: s(16) }]}>🗺️ See it on my island</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F3FF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, gap: 8 },
  roundButton: { backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center', alignItems: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontWeight: '900', color: '#1a1a1a' },
  subtitle: { color: '#64748B', fontWeight: '700', marginTop: 2 },
  balance: { backgroundColor: '#FEF3C7', borderWidth: 2, borderColor: '#F59E0B' },
  balanceText: { fontWeight: '900', color: '#78350F' },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#FCD34D',
    marginTop: 8,
  },
  goalTitle: { fontWeight: '900', color: '#1E293B' },
  goalSub: { fontWeight: '800', color: '#92400E', marginTop: 4 },
  bar: { backgroundColor: '#E2E8F0', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#F59E0B' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  cardOwned: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  cardGoal: { borderColor: '#FCD34D' },
  cardTitle: { fontWeight: '900', color: '#1E293B', marginTop: 2 },
  cardBlurb: { fontWeight: '600', color: '#64748B', textAlign: 'center', marginTop: 2, minHeight: 30 },
  cta: { alignSelf: 'stretch', alignItems: 'center' },
  ctaOwned: { backgroundColor: '#22C55E' },
  ctaBuy: { backgroundColor: '#8B5CF6' },
  ctaConfirm: { backgroundColor: '#F59E0B' },
  ctaSave: { backgroundColor: '#EDE9FE' },
  ctaText: { fontWeight: '900', color: '#FFFFFF' },
  ctaTextDark: { color: '#5B21B6' },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(245, 243, 255, 0.97)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  boughtTitle: { fontWeight: '900', color: '#6D28D9', marginTop: 8 },
  boughtSub: { fontWeight: '800', color: '#334155', textAlign: 'center', marginTop: 4 },
  primaryBtn: { backgroundColor: '#22C55E' },
  primaryBtnText: { fontWeight: '900', color: '#FFFFFF' },
  secondaryBtn: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#DDD6FE' },
  secondaryBtnText: { fontWeight: '900', color: '#1E293B' },
});
