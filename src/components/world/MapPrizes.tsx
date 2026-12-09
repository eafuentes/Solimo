import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { PRIZES, type Prize } from '@/lib/prizes';

/**
 * The prizes a child bought, living on their map. Most of them move, so the
 * map feels like a little world: the boat sails, the turtle swims, the
 * parrot flies, the dragon soars over everything.
 */
export function MapPrizes({
  owned,
  mapW,
  mapH,
  islandSize,
  /** Just bought: pops in with a bounce */
  fresh,
}: {
  owned: string[];
  mapW: number;
  mapH: number;
  islandSize: number;
  fresh?: string;
}) {
  return (
    <>
      {PRIZES.filter((p) => owned.includes(p.id)).map((p) => (
        <MapPrize key={p.id} prize={p} mapW={mapW} mapH={mapH} size={islandSize * 0.42 * (p.scale ?? 1)} fresh={fresh === p.id} />
      ))}
    </>
  );
}

function loop(anim: Animated.Value, duration: number, easing = Easing.inOut(Easing.sin)) {
  return Animated.loop(
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration, easing, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0, duration, easing, useNativeDriver: true }),
    ])
  );
}

function MapPrize({ prize, mapW, mapH, size, fresh }: { prize: Prize; mapW: number; mapH: number; size: number; fresh: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(fresh ? 0 : 1)).current;

  useEffect(() => {
    // Each kind moves at its own pace; a random start keeps them out of step
    const speed: Record<Prize['motion'], number> = {
      still: 0, bob: 1600, sail: 7000, swim: 2600, walk: 1800, fly: 3200, jump: 1400, soar: 9000,
    };
    if (prize.motion === 'still') return;
    t.setValue(Math.random());
    const l = loop(t, speed[prize.motion], prize.motion === 'jump' ? Easing.out(Easing.quad) : undefined);
    l.start();
    return () => l.stop();
  }, [t, prize.motion]);

  useEffect(() => {
    if (fresh) Animated.spring(pop, { toValue: 1, friction: 3, tension: 60, useNativeDriver: true }).start();
  }, [fresh, pop]);

  const u = Math.min(mapW, mapH); // motion distances scale with the map
  const range = (a: number, b: number) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const rot = (a: string, b: string) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const transform: Array<Record<string, Animated.AnimatedInterpolation<number | string> | number>> = [];
  switch (prize.motion) {
    case 'bob':
      transform.push({ translateY: range(0, -u * 0.015) }, { rotate: rot('-4deg', '4deg') });
      break;
    case 'sail':
      // Across the lagoon and back
      transform.push({ translateX: range(-u * 0.14, u * 0.14) }, { translateY: range(0, -u * 0.01) });
      break;
    case 'swim':
      transform.push({ translateX: range(-u * 0.04, u * 0.04) }, { translateY: range(u * 0.015, -u * 0.015) });
      break;
    case 'walk':
      transform.push({ translateX: range(-u * 0.05, u * 0.05) }, { rotate: rot('-6deg', '6deg') });
      break;
    case 'fly':
      transform.push(
        { translateX: range(-u * 0.06, u * 0.06) },
        { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -u * 0.05, 0] }) }
      );
      break;
    case 'jump':
      transform.push(
        { translateY: t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, -u * 0.06, 0] }) },
        { rotate: rot('20deg', '-25deg') }
      );
      break;
    case 'soar':
      // A big lazy loop over the whole map
      transform.push(
        { translateX: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [-u * 0.3, 0, u * 0.3, 0, -u * 0.3] }) },
        { translateY: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -u * 0.18, 0, u * 0.18, 0] }) }
      );
      break;
  }
  transform.push({ scale: pop });

  return (
    <Animated.Text
      pointerEvents="none"
      accessibilityLabel={prize.name}
      style={[
        styles.prize,
        {
          fontSize: size,
          lineHeight: size * 1.2,
          left: prize.x * mapW - size / 2,
          top: prize.y * mapH - size * 0.6,
          zIndex: prize.motion === 'soar' || prize.motion === 'fly' ? 5 : 1,
          transform: transform as never,
        },
      ]}
    >
      {prize.emoji}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  prize: {
    position: 'absolute',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
});
