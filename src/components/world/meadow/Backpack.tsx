import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import type { BackpackItem, Build, CityBlock } from '@/lib/camp';
import { playEffect } from '@/lib/sfx';
import { CityArt, hasCityArt } from './CityArt';
import { Art } from '@/components/art/StickerArt';

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  size: number;
  open: boolean;
  onToggle: () => void;
  /** Build pieces waiting, and what they build */
  pieces: number;
  build: Build | null;
  onPiece: () => void;
  items: BackpackItem[];
  onItem: (item: BackpackItem) => void;
  /** Something is being dragged over the backpack */
  hot: boolean;
  /** Bumped when something new goes in (a bounce) */
  bumpKey: number;
  /** Where the button is on screen, for drops */
  onRect: (r: Rect) => void;
  /** City blocks: always there, as many as the child wants */
  city: CityBlock[];
  /** Ids of the town pieces unlocked; the rest show as locked silhouettes */
  cityOpen: string[];
  /** Just unlocked: it sparkles */
  cityFresh?: string;
  onCity: (block: CityBlock) => void;
}

/**
 * The backpack: everything the child won lives here. Tap it to open a tray;
 * tap a thing in the tray and it drops onto the meadow. A build piece (from
 * the treasure chest) sends Kaiten to build. Drag things back onto it to put
 * them away.
 */
export function Backpack({ size, open, onToggle, pieces, build, onPiece, items, onItem, hot, bumpKey, onRect, city, cityOpen, cityFresh, onCity }: Props) {
  const slide = useRef(new Animated.Value(0)).current;
  const bump = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const btn = useRef<Measurable | null>(null);
  const trayH = size * 1.9;

  useEffect(() => {
    Animated.spring(slide, { toValue: open ? 1 : 0, friction: 8, tension: 80, useNativeDriver: true }).start();
    // The button moves with the tray: measure again once it settles
    const t = setTimeout(() => btn.current?.measureInWindow((x, y, w, h) => onRect({ x, y, w, h })), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!bumpKey) return;
    bump.setValue(0);
    Animated.sequence([
      Animated.timing(bump, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(bump, { toValue: 0, friction: 3, useNativeDriver: true }),
    ]).start();
  }, [bumpKey, bump]);

  // A piece waiting: the backpack (and the piece in the tray) glow
  useEffect(() => {
    if (pieces <= 0 && !cityFresh) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pieces, cityFresh, glow]);

  const chip = size * 1.15;

  // The newest town piece sparkles until it's built
  const glowFresh = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!cityFresh || !open) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowFresh, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glowFresh, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [cityFresh, open, glowFresh]);

  return (
    <>
      {/* The tray */}
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[
          styles.tray,
          {
            height: trayH,
            borderTopLeftRadius: size * 0.4,
            borderTopRightRadius: size * 0.4,
            opacity: slide,
            transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [trayH, 0] }) }],
          },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingLeft: size * 1.55, paddingRight: size * 0.4, gap: size * 0.2, alignItems: 'center' }}
          style={{ flex: 1 }}
        >
          {pieces > 0 && build && (
            <Pressable onPress={onPiece} accessibilityRole="button" accessibilityLabel={`${build.name} piece. Tap to build`}>
              <Animated.View
                style={[
                  styles.chip,
                  styles.pieceChip,
                  {
                    width: chip * 1.35,
                    height: chip,
                    borderRadius: chip * 0.25,
                    transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
                  },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Art emoji="🔨" size={chip * 0.4} />
                  <Art emoji={build.emoji} size={chip * 0.5} />
                </View>
                <Text style={[styles.pieceText, { fontSize: chip * 0.16 }]}>{pieces > 1 ? `${pieces} pieces` : 'Build!'}</Text>
              </Animated.View>
            </Pressable>
          )}
          {/* Build a town: houses and shops (hammered up where they land), trees, cars */}
          {city.map((c) => {
            const open = cityOpen.includes(c.id);
            const fresh = c.id === cityFresh;
            return (
              <Pressable
                key={`city-${c.id}`}
                onPress={() => onCity(c)}
                accessibilityRole="button"
                accessibilityLabel={open ? `${c.name}. Tap to build` : `${c.name}. Locked: play the trail to get it`}
              >
                <Animated.View
                  style={[
                    styles.chip,
                    open ? styles.cityChip : styles.lockedChip,
                    { width: chip, height: chip, borderRadius: chip * 0.25 },
                    fresh && { borderColor: '#FFD34D', transform: [{ scale: glowFresh.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] },
                  ]}
                >
                  <View style={{ opacity: open ? 1 : 0.18 }}>
                    {hasCityArt(c.id) ? <CityArt id={c.id} size={chip * 0.78} /> : <Text style={{ fontSize: chip * 0.55 }}>{c.emoji}</Text>}
                  </View>
                  {!open && (
                    <View style={[StyleSheet.absoluteFill, styles.lockOver]}>
                      <Art emoji="🔒" size={chip * 0.42} />
                    </View>
                  )}
                  {open && c.hammer && !fresh && (
                    <View style={[styles.hammerTag, { width: chip * 0.36, height: chip * 0.36, borderRadius: chip * 0.18 }]}>
                      <Art emoji="🔨" size={chip * 0.28} />
                    </View>
                  )}
                  {fresh && (
                    <View style={[styles.hammerTag, styles.freshTag, { minWidth: chip * 0.5, height: chip * 0.34, borderRadius: chip * 0.17 }]}>
                      <Text style={{ fontSize: chip * 0.17, color: '#FFFFFF', fontWeight: '900' }}>NEW</Text>
                    </View>
                  )}
                </Animated.View>
              </Pressable>
            );
          })}
          {items.length > 0 && <View style={[styles.divider, { height: chip * 0.8 }]} />}
          {items.map((it) => (
            <Pressable
              key={`${it.kind}-${it.ref}`}
              onPress={() => onItem(it)}
              accessibilityRole="button"
              accessibilityLabel={`${it.name}${it.left > 0 ? '' : ', already on the meadow'}`}
            >
              <View style={[styles.chip, { width: chip, height: chip, borderRadius: chip * 0.25, opacity: it.left > 0 ? 1 : 0.35 }]}>
                <Art emoji={it.emoji} size={chip * 0.74} />
                {it.left > 1 && (
                  <View style={[styles.count, { minWidth: chip * 0.32, height: chip * 0.32, borderRadius: chip * 0.16 }]}>
                    <Text style={{ fontSize: chip * 0.18, color: '#FFFFFF', fontWeight: '900' }}>{it.left}</Text>
                  </View>
                )}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>

      {/* The backpack button */}
      <Animated.View
        style={[
          styles.btnWrap,
          {
            left: size * 0.25,
            bottom: size * 0.25,
            transform: [
              { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -(trayH - size * 1.35) / 2] }) },
              { scale: bump.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) },
              { scale: hot ? 1.2 : 1 },
            ],
          },
        ]}
      >
        {(pieces > 0 || !!cityFresh) && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.btnGlow,
              {
                width: size * 1.4,
                height: size * 1.4,
                borderRadius: size,
                left: -size * 0.2,
                top: -size * 0.2,
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.2, 0.7] }),
              },
            ]}
          />
        )}
        <Pressable
          ref={btn as never}
          onLayout={() => btn.current?.measureInWindow((x, y, w, h) => onRect({ x, y, w, h }))}
          onPress={() => {
            void playEffect('pop', 0.5);
            onToggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close backpack' : 'Open backpack'}
          style={[
            styles.btn,
            { width: size, height: size, borderRadius: size * 0.34, backgroundColor: hot ? '#FDE68A' : '#FF9F43' },
          ]}
        >
          {open ? <Text style={{ fontSize: size * 0.56 }}>✖️</Text> : <Art emoji="🎒" size={size * 0.72} />}
          {pieces === 0 && !!cityFresh && !open && (
            <View style={[styles.badge, { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21, right: -size * 0.12, top: -size * 0.12 }]}>
              <Text style={{ fontSize: size * 0.22 }}>🏗️</Text>
            </View>
          )}
          {pieces > 0 && !open && (
            <View style={[styles.badge, { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21, right: -size * 0.12, top: -size * 0.12 }]}>
              <Art emoji="🔨" size={size * 0.3} />
            </View>
          )}
        </Pressable>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  tray: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 248, 225, 0.97)',
    borderWidth: 4,
    borderBottomWidth: 0,
    borderColor: '#C98A4B',
    zIndex: 70,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#E5C98F',
    borderBottomWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieceChip: { backgroundColor: '#FFE8A3', borderColor: '#F59E0B' },
  cityChip: { backgroundColor: '#E0F2FE', borderColor: '#7CC4F0' },
  lockedChip: { backgroundColor: '#E5E7EB', borderColor: '#C4C9D1' },
  lockOver: { alignItems: 'center', justifyContent: 'center' },
  freshTag: { backgroundColor: '#FF4D6D', borderColor: '#FFFFFF', paddingHorizontal: 4 },
  hammerTag: {
    position: 'absolute',
    right: -5,
    top: -5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { width: 4, borderRadius: 2, backgroundColor: '#E5C98F', marginHorizontal: 4 },
  pieceText: { fontWeight: '900', color: '#92400E', marginTop: 2 },
  count: {
    position: 'absolute',
    right: -4,
    top: -4,
    backgroundColor: '#4D96FF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  btnWrap: { position: 'absolute', zIndex: 80 },
  btnGlow: { position: 'absolute', backgroundColor: '#FFE873' },
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 6,
  },
  badge: { position: 'absolute', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F59E0B' },
});
