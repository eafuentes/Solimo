import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { playEffect } from '@/lib/sfx';
import { say } from '@/lib/speech';
import type { StickerAward } from '@/lib/stickers';
import type { CityBlock } from '@/lib/camp';
import { CityArt } from '@/components/world/meadow/CityArt';
import type { TicketAward } from '@/lib/tickets';
import { Art } from '@/components/art/StickerArt';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;

interface Props {
  islandColor: string;
  /** Dark or light text on the island's color */
  ink: string;
  sticker: StickerAward | null;
  /** A town piece this quest unlocked (null: none; undefined: still working it out) */
  building?: CityBlock | null;
  tickets: TicketAward | null;
  /** The island grew a new stage with this visit */
  grew: { emoji: string; name: string } | null;
  islandName: string;
  backLabel: string;
  onBack: () => void;
  onAgain: () => void;
  /** Kaiten noticed a strength this week: said after the prize line (undefined while checking) */
  noticed?: string | null;
}

/**
 * The end of a game, fast: in about three seconds the child sees confetti,
 * the sticker they won pops out, their tickets fly up into the counter, and
 * Kaiten says it all in one line. Then one big button back to the trail.
 * (It used to be a long page: stars, badges, a ticket breakdown, a pack to
 * open, and several lines of speech, which was a lot of waiting.)
 */
export function QuestEnd({
  islandColor,
  ink,
  sticker,
  building,
  tickets,
  grew,
  islandName,
  backLabel,
  onBack,
  onAgain,
  noticed,
}: Props) {
  const { s, width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const title = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const card2 = useRef(new Animated.Value(0)).current;
  const rays = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const pill = useRef(new Animated.Value(0)).current;
  const btn = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [shownBalance, setShownBalance] = useState<number | null>(null);
  const [flying, setFlying] = useState(false);
  const spoke = useRef(false);

  // Confetti, title, Kaiten jumping, the rays turning
  useEffect(() => {
    void playEffect('fanfare', 0.6);
    if (Platform.OS !== 'web')
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.spring(title, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
    const spin = Animated.loop(
      Animated.timing(rays, {
        toValue: 1,
        duration: 16000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spin.start();
    const jump = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, {
          toValue: 1,
          duration: 230,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(hop, {
          toValue: 0,
          duration: 230,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(500),
      ]),
      { iterations: 3 }
    );
    jump.start();
    // The way back appears quickly and then keeps inviting a tap
    let invite: Animated.CompositeAnimation | undefined;
    const t = setTimeout(() => {
      Animated.spring(btn, { toValue: 1, friction: 6, useNativeDriver: true }).start();
      invite = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 600,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0,
            duration: 600,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      invite.start();
    }, 1600);
    return () => {
      spin.stop();
      jump.stop();
      invite?.stop();
      clearTimeout(t);
    };
  }, [title, rays, hop, btn, pulse]);

  // The sticker pops out as soon as it's known
  useEffect(() => {
    if (!sticker) return;
    const t = setTimeout(() => {
      void playEffect('pop', 0.7);
      Animated.spring(card, {
        toValue: 1,
        friction: 4,
        tension: 70,
        useNativeDriver: true,
      }).start();
    }, 350);
    return () => clearTimeout(t);
  }, [sticker, card]);

  // A new town piece pops out right after the sticker
  useEffect(() => {
    if (!building) return;
    const t = setTimeout(() => {
      void playEffect('whee', 0.6);
      Animated.spring(card2, { toValue: 1, friction: 4, tension: 70, useNativeDriver: true }).start();
    }, 900);
    return () => clearTimeout(t);
  }, [building, card2]);

  // Tickets: the pill pops, a few tickets fly up into the counter, which counts up
  useEffect(() => {
    if (!tickets) return;
    const before = tickets.state.balance - tickets.total;
    setShownBalance(before);
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    timers.push(
      setTimeout(() => {
        Animated.spring(pill, {
          toValue: 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        }).start();
      }, 800)
    );
    timers.push(setTimeout(() => setFlying(true), 1100));
    const steps = Math.min(tickets.total, 10);
    for (let k = 1; k <= steps; k++) {
      timers.push(
        setTimeout(
          () => {
            setShownBalance(Math.round(before + (tickets.total * k) / steps));
            if (k % 3 === 1) void playEffect('clink', 0.5);
          },
          1550 + k * 60
        )
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [tickets, pill]);

  // One line from Kaiten says it all
  useEffect(() => {
    if (spoke.current || !sticker || !tickets || building === undefined || noticed === undefined) return;
    spoke.current = true;
    const name = sticker.sticker.name;
    const what = sticker.sticker.shiny
      ? `a super rare shiny ${name}`
      : sticker.isNew
        ? `a new ${name} sticker`
        : `another ${name}`;
    // A new building is the big news: say it instead of the tickets (they fly up anyway)
    const line = building
      ? `You did it! You got ${what}, and a new ${building.name} for our town!`
      : `You did it! You got ${what}, and ${tickets.total} tickets!`;
    const t = setTimeout(() => {
      void say(line, 'praise');
      // Its own line (queued), so the prize line keeps Kaiten's recorded voice
      if (noticed) void say(noticed, 'praise', { interrupt: false });
    }, 700);
    return () => clearTimeout(t);
  }, [sticker, tickets, building, noticed]);

  const confetti = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        e: ['🎉', '⭐', '🎊', '✨'][i % 4],
        x: (i / 16) * width + (Math.random() - 0.5) * 40,
        delay: Math.random() * 400,
        drift: (Math.random() - 0.5) * 80,
        spin: (Math.random() - 0.5) * 720,
      })),
    [width]
  );

  const cardSize = Math.min(s(190), width * 0.5, height * 0.28);
  const kaitenH = Math.min(s(190), height * 0.26);
  const kaitenW = kaitenH * ASPECT;
  /** With a new town piece the two cards share the row: shrink them to fit */
  const cs = building ? Math.min(cardSize, (width - kaitenW - s(48)) / 1.55) : cardSize;
  const raySize = Math.max(width, height) * 1.2;

  return (
    <View style={[styles.root, { backgroundColor: islandColor }]}>
      {/* Sun rays turning slowly behind everything */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.rays,
          {
            width: raySize,
            height: raySize,
            left: (width - raySize) / 2,
            top: height * 0.42 - raySize / 2,
            transform: [
              { rotate: rays.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
            ],
          },
        ]}
      >
        <Svg width={raySize} height={raySize} viewBox="-100 -100 200 200">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const b = a + Math.PI / 12;
            return (
              <Path
                key={i}
                d={`M0 0 L ${Math.cos(a) * 100} ${Math.sin(a) * 100} L ${Math.cos(b) * 100} ${Math.sin(b) * 100} Z`}
                fill="#FFFFFF"
                opacity={0.16}
              />
            );
          })}
        </Svg>
      </Animated.View>

      {confetti.map((c, i) => (
        <Confetti key={i} {...c} height={height} size={s(28)} />
      ))}

      {/* Ticket counter */}
      <View
        style={[
          styles.counter,
          {
            top: insets.top + s(12),
            left: s(16),
            paddingHorizontal: s(14),
            height: s(50),
            borderRadius: s(16),
          },
        ]}
      >
        <Art emoji="🎟" size={s(32)} />
        <Text style={[styles.counterText, { fontSize: s(24) }]}>{shownBalance ?? '…'}</Text>
      </View>

      <View
        style={[
          styles.center,
          { paddingTop: insets.top + s(70), paddingBottom: insets.bottom + s(20) },
        ]}
      >
        <View style={styles.middle}>
          <Animated.Text
            style={[
              styles.title,
              {
                fontSize: s(44),
                color: ink,
                transform: [
                  { scale: title.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
                ],
                opacity: title,
              },
            ]}
          >
            You did it!
          </Animated.Text>

          <View style={[styles.row, { gap: s(12), marginTop: s(10) }]}>
            <Animated.View
              style={{
                transform: [
                  {
                    translateY: hop.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -kaitenH * 0.18],
                    }),
                  },
                ],
              }}
            >
              <Image
                source={CUTOUT}
                style={{ width: kaitenW, height: kaitenH }}
                resizeMode="contain"
              />
            </Animated.View>

            {/* The sticker, and a new town piece fanned out in front of it */}
            <View style={building ? { width: cs * 1.55, height: cs * 1.25 } : undefined}>
            <Animated.View
              style={[
                styles.card,
                {
                  width: cs,
                  height: cs * 1.12,
                  borderRadius: cs * 0.16,
                  borderColor: sticker?.sticker.shiny ? '#FFD93D' : '#FFFFFF',
                  opacity: card,
                  transform: [
                    { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
                    {
                      rotate: card.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['-30deg', '-4deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Art emoji={sticker?.sticker.emoji ?? '🎁'} size={cs * 0.6} />
              <Text style={[styles.cardName, { fontSize: s(17) }]} numberOfLines={1}>
                {sticker?.sticker.name ?? ''}
              </Text>
              {sticker && (sticker.isNew || sticker.sticker.shiny) && (
                <View
                  style={[
                    styles.newTag,
                    { paddingHorizontal: s(10), borderRadius: s(10), top: -s(12), right: -s(10) },
                  ]}
                >
                  <Text style={[styles.newText, { fontSize: s(14) }]}>
                    {sticker.sticker.shiny ? '✨ RARE' : 'NEW!'}
                  </Text>
                </View>
              )}
            </Animated.View>
            {building && (
              <Animated.View
                style={[
                  styles.card,
                  {
                    position: 'absolute',
                    left: cs * 0.75,
                    top: cs * 0.26,
                    width: cs * 0.8,
                    height: cs * 0.92,
                    borderRadius: cs * 0.14,
                    borderColor: '#7CC4F0',
                    backgroundColor: '#E0F2FE',
                    opacity: card2,
                    transform: [
                      { scale: card2.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
                      { rotate: card2.interpolate({ inputRange: [0, 1], outputRange: ['30deg', '6deg'] }) },
                    ],
                  },
                ]}
              >
                <CityArt id={building.id} size={cs * 0.55} />
                <Text style={[styles.cardName, { fontSize: s(15) }]} numberOfLines={1}>
                  {building.name}
                </Text>
                <View style={[styles.newTag, { paddingHorizontal: s(10), borderRadius: s(10), top: -s(12), right: -s(10), backgroundColor: '#4D96FF' }]}>
                  <Text style={[styles.newText, { fontSize: s(14) }]}>🏗️ NEW!</Text>
                </View>
              </Animated.View>
            )}
            </View>
          </View>

          {/* +N tickets, which fly up into the counter */}
          <View style={{ marginTop: s(16), alignItems: 'center' }}>
            <Animated.View
              style={[
                styles.pill,
                {
                  paddingHorizontal: s(18),
                  paddingVertical: s(8),
                  borderRadius: s(24),
                  opacity: pill,
                  transform: [
                    { scale: pill.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  ],
                },
              ]}
            >
              <Text style={[styles.pillText, { fontSize: s(26) }]}>+{tickets?.total ?? 0} 🎟️</Text>
            </Animated.View>
            {flying &&
              [0, 1, 2, 3, 4].map((k) => (
                <FlyingTicket
                  key={k}
                  delay={k * 70}
                  size={s(26)}
                  toX={-(width / 2) + s(60)}
                  toY={-(height * 0.55)}
                />
              ))}
          </View>

          {grew && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6), marginTop: s(10) }}>
              <Art emoji={grew.emoji} size={s(30)} />
              <Text style={[styles.grew, { fontSize: s(17), color: ink, flexShrink: 1 }]}>
                {islandName} got {grew.name}!
              </Text>
            </View>
          )}
        </View>

        <Animated.View
          style={{
            width: '100%',
            maxWidth: s(460),
            alignItems: 'center',
            opacity: btn,
            transform: [
              { translateY: btn.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
            ],
          }}
        >
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            style={[styles.back, { paddingVertical: s(18), borderRadius: s(24), width: '100%' }]}
          >
            <Text style={[styles.backText, { fontSize: s(24) }]}>{backLabel}</Text>
          </Pressable>
        </Animated.View>
        <Pressable
          onPress={onAgain}
          accessibilityRole="button"
          style={{ paddingVertical: s(12), paddingHorizontal: s(24) }}
        >
          <Text style={[styles.again, { fontSize: s(17), color: ink }]}>🔄 Play again</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Confetti({
  e,
  x,
  delay,
  drift,
  spin,
  height,
  size,
}: {
  e: string;
  x: number;
  delay: number;
  drift: number;
  spin: number;
  height: number;
  size: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: 2200,
      delay,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [t, delay]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.confetti,
        {
          left: x,
          fontSize: size,
          opacity: t.interpolate({ inputRange: [0, 0.05, 0.85, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-size * 2, height] }) },
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${spin}deg`] }) },
          ],
        },
      ]}
    >
      {e}
    </Animated.Text>
  );
}

function FlyingTicket({
  delay,
  size,
  toX,
  toY,
}: {
  delay: number;
  size: number;
  toX: number;
  toY: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: 520,
      delay,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [t, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flying,
        {
          opacity: t.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, toX] }) },
            {
              translateY: t.interpolate({
                inputRange: [0, 0.4, 1],
                outputRange: [0, toY * 0.2 - 40, toY],
              }),
            },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.6] }) },
          ],
        },
      ]}
    >
      <Art emoji="🎟" size={(size) * 1.15} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  rays: { position: 'absolute' },
  confetti: { position: 'absolute', top: 0, zIndex: 5 },
  counter: {
    position: 'absolute',
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#B7742F',
    borderWidth: 3,
    borderColor: '#7A4A1E',
  },
  counterText: { color: '#FFFFFF', fontWeight: '900' },
  center: { flex: 1, alignItems: 'center', paddingHorizontal: 20 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%' },
  title: {
    fontWeight: '900',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 8,
  },
  cardName: { fontWeight: '900', color: '#1E293B', marginTop: 4 },
  newTag: {
    position: 'absolute',
    backgroundColor: '#FF4D6D',
    paddingVertical: 3,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  newText: { color: '#FFFFFF', fontWeight: '900' },
  pill: { backgroundColor: '#FFFFFF', borderWidth: 4, borderColor: '#FFD93D' },
  pillText: { fontWeight: '900', color: '#7A4A1E' },
  flying: { position: 'absolute', top: 8 },
  grew: { fontWeight: '800' },
  back: {
    backgroundColor: '#22C55E',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#15803D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  backText: { color: '#FFFFFF', fontWeight: '900' },
  again: { fontWeight: '800', opacity: 0.85 },
});
