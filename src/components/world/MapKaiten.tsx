import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ActivityId } from '@/types';
import { ISLANDS } from '@/lib/islandMeta';
import { playEffect } from '@/lib/sfx';

const CUTOUT = require('../../../assets/characters/kaiten-cutout.png');
const ASPECT = 357 / 800;
const KEY = 'solimo_kaitenAt';

/**
 * Little Kaiten (carrying Little Buddy) on the island map. He stands by
 * today's island; when today's quest is on a new island, he hops over to it
 * from where he was last time, so the map shows where the adventure is.
 */
export function MapKaiten({
  todaysActivityId,
  mapW,
  mapH,
  islandSize,
}: {
  todaysActivityId: ActivityId;
  mapW: number;
  mapH: number;
  islandSize: number;
}) {
  const h = islandSize * 0.85;
  const w = h * ASPECT;
  // Where he stands for an island: on its lower-left shore, clear of the "!" badge
  const spot = (id: ActivityId) => {
    const island = ISLANDS.find((i) => i.id === id) ?? ISLANDS[0];
    const x = Math.min(Math.max(island.mapX * mapW - islandSize * 0.68, w / 2 + 2), mapW - w / 2 - 2);
    const y = Math.min(Math.max(island.mapY * mapH + islandSize * 0.45, h + 2), mapH - 4);
    return { x, y };
  };
  const target = spot(todaysActivityId);

  const pos = useRef(new Animated.ValueXY({ x: target.x, y: target.y })).current;
  const hop = useRef(new Animated.Value(0)).current;
  const facing = useRef(new Animated.Value(1)).current;
  const [ready, setReady] = useState(false);

  // Arrive: hop over from the island he was on last time
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const from = (await AsyncStorage.getItem(KEY).catch(() => null)) as ActivityId | null;
      if (cancelled) return;
      const to = spot(todaysActivityId);
      if (!from || from === todaysActivityId || !ISLANDS.some((i) => i.id === from)) {
        pos.setValue(to);
        setReady(true);
      } else {
        const start = spot(from);
        pos.setValue(start);
        facing.setValue(to.x >= start.x ? 1 : -1);
        setReady(true);
        const hops = 4;
        for (let k = 0; k < hops; k++) setTimeout(() => void playEffect('hop', 0.35), k * 380);
        const one = Animated.sequence([
          Animated.timing(hop, { toValue: 1, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]);
        Animated.parallel([
          Animated.timing(pos, { toValue: to, duration: hops * 380, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.loop(one, { iterations: hops }),
        ]).start(() => facing.setValue(1));
      }
      void AsyncStorage.setItem(KEY, todaysActivityId).catch(() => {});
    })();
    return () => {
      cancelled = true;
    };
    // Only when the day's island changes; sizes are read when it runs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todaysActivityId]);

  // Keep him on his spot when the map is resized (rotation, split view)
  useEffect(() => {
    if (ready) pos.setValue(spot(todaysActivityId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapW, mapH]);

  // While waiting: a little happy hop now and then
  useEffect(() => {
    const t = setInterval(() => {
      Animated.sequence([
        Animated.timing(hop, { toValue: 0.7, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0.4, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 120, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start();
    }, 4200 + Math.random() * 1500);
    return () => clearInterval(t);
  }, [hop]);

  if (!ready) return null;
  const lift = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -h * 0.28] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        { width: w, height: h, transform: [{ translateX: Animated.subtract(pos.x, w / 2) }, { translateY: Animated.subtract(pos.y, h) }] },
      ]}
      accessibilityLabel="Kaiten is waiting at today's island"
    >
      <Animated.View
        style={[
          styles.shadow,
          {
            width: w * 0.8,
            height: w * 0.18,
            left: w * 0.1,
            bottom: -w * 0.05,
            borderRadius: w,
            transform: [{ scaleX: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) }],
          },
        ]}
      />
      <Animated.View style={{ transform: [{ translateY: lift }, { scaleX: facing }] }}>
        <Image source={CUTOUT} style={{ width: w, height: h }} resizeMode="contain" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, top: 0, zIndex: 4 },
  shadow: { position: 'absolute', backgroundColor: 'rgba(15, 23, 42, 0.22)' },
});
