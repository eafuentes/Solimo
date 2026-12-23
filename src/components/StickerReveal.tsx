import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, Animated, Easing, Platform } from 'react-native';
import { Text } from '@/components/Text';
import * as Haptics from 'expo-haptics';
import { StickerAward, STICKERS_PER_ISLAND } from '@/lib/stickers';
import { useLayout } from '@/lib/layout';
import { say } from '@/lib/speech';
import { Art } from '@/components/art/StickerArt';

interface StickerRevealProps {
  award: StickerAward | null;
  islandName: string;
}

/**
 * The end-of-quest sticker pack. The child taps to open it — doing the
 * unwrapping themselves makes the reward feel earned and exciting.
 */
export function StickerReveal({ award, islandName }: StickerRevealProps) {
  const { s } = useLayout();
  const [opened, setOpened] = useState(false);
  const wiggle = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;

  // Unopened pack wiggles to invite a tap
  useEffect(() => {
    if (opened) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(wiggle, { toValue: -1, duration: 120, useNativeDriver: true }),
        Animated.timing(wiggle, { toValue: 0, duration: 120, useNativeDriver: true }),
        Animated.delay(900),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opened, wiggle]);

  useEffect(() => {
    if (!opened || !award?.sticker.shiny) return;
    const loop = Animated.loop(
      Animated.timing(shine, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [opened, award, shine]);

  if (!award) return null;
  const { sticker, isNew, count, ownedOnIsland } = award;

  const open = () => {
    if (opened) return;
    setOpened(true);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }).start();
    const line = sticker.shiny
      ? `Wow! A super rare shiny ${sticker.name}!`
      : isNew
        ? `You found a new sticker! A ${sticker.name}!`
        : `Another ${sticker.name}! Now you have ${count}!`;
    setTimeout(() => void say(line, 'praise'), 250);
  };

  const size = s(150);

  if (!opened) {
    return (
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open your sticker pack">
        <Animated.View
          style={[
            styles.pack,
            {
              width: size,
              height: size * 1.15,
              borderRadius: s(22),
              transform: [{ rotate: wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-6deg', '6deg'] }) }],
            },
          ]}
        >
          <Text style={{ fontSize: s(56) }}>🎁</Text>
          <Text style={[styles.packText, { fontSize: s(15) }]}>Tap to open!</Text>
        </Animated.View>
      </Pressable>
    );
  }

  return (
    <View style={styles.revealWrap}>
      <Animated.View
        style={[
          styles.sticker,
          sticker.shiny && styles.stickerShiny,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            opacity: pop,
            transform: [
              { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
              { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '0deg'] }) },
            ],
          },
        ]}
      >
        {sticker.shiny && (
          <Animated.Text
            style={[
              styles.sparkle,
              { fontSize: s(26), transform: [{ rotate: shine.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
            ]}
          >
            ✨
          </Animated.Text>
        )}
        <Art emoji={sticker.emoji} size={s(92)} />
      </Animated.View>
      {isNew && (
        <View style={[styles.newTag, sticker.shiny && styles.newTagShiny]}>
          <Text style={[styles.newTagText, { fontSize: s(13) }]}>{sticker.shiny ? '✨ SHINY!' : 'NEW!'}</Text>
        </View>
      )}
      <Text style={[styles.stickerName, { fontSize: s(22) }]}>{sticker.name}</Text>
      <Text style={[styles.stickerMeta, { fontSize: s(14) }]}>
        {isNew ? '' : `You have ${count} • `}
        {ownedOnIsland}/{STICKERS_PER_ISLAND} {islandName} stickers
        {ownedOnIsland === STICKERS_PER_ISLAND ? ' 🏆' : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pack: {
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderColor: '#FDE68A',
    shadowColor: '#6D28D9',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  packText: { color: '#FFFFFF', fontWeight: '900', marginTop: 6 },
  revealWrap: { alignItems: 'center' },
  sticker: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 6,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  stickerShiny: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  sparkle: { position: 'absolute', top: 6, right: 10 },
  newTag: {
    marginTop: -14,
    backgroundColor: '#22C55E',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  newTagShiny: { backgroundColor: '#F59E0B' },
  newTagText: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1 },
  stickerName: { fontWeight: '900', color: '#1a1a1a', marginTop: 10 },
  stickerMeta: { color: '#4B5563', fontWeight: '700', marginTop: 4, textAlign: 'center' },
});
