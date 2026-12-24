import React, { useCallback, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Pressable, Animated } from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { ISLANDS, SPACE, VALLEY } from '@/lib/islandMeta';
import {
  STICKERS,
  STICKERS_PER_ISLAND,
  Sticker,
  StickerCollection,
  countOwned,
  getStickerCollection,
} from '@/lib/stickers';
import { useLayout } from '@/lib/layout';
import { say, stopSpeaking } from '@/lib/speech';
import { Art } from '@/components/art/StickerArt';

/**
 * Sticker Book — every island's set of six. Collected stickers are bright
 * and tappable (they say their name); missing ones are mystery slots, so
 * the child can always see what's left to find.
 */
export default function StickerBookScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const [collection, setCollection] = useState<StickerCollection>({});

  useFocusEffect(
    useCallback(() => {
      getStickerCollection().then(setCollection);
      return () => stopSpeaking();
    }, [])
  );

  const total = countOwned(collection);
  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  // Two islands side by side on wide screens
  const sectionColumns = layout.sizeClass === 'wide' ? 2 : 1;
  const contentWidth = Math.min(layout.width - sidePad * 2, 1100);
  const sectionGap = s(16);
  const sectionWidth = (contentWidth - sectionGap * (sectionColumns - 1)) / sectionColumns;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, { paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backButton, { width: s(44), height: s(44), borderRadius: s(22) }]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={{ fontSize: s(24), fontWeight: '700' }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { fontSize: s(26) }]}>📒 Sticker Book</Text>
          <Text style={[styles.subtitle, { fontSize: s(14) }]}>
            {total} of {STICKERS.length} stickers found
          </Text>
        </View>
        <View style={{ width: s(44) }} />
      </View>

      <View style={[styles.totalBarTrack, { width: contentWidth, height: s(12) }]}>
        <View style={[styles.totalBarFill, { width: `${(total / STICKERS.length) * 100}%` }]} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: sidePad,
          paddingBottom: insets.bottom + 32,
          alignItems: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.sections, { width: contentWidth, gap: sectionGap }]}>
          {[...ISLANDS, SPACE, VALLEY].map((island) => {
            const set = STICKERS.filter((st) => st.island === island.id);
            const owned = set.filter((st) => collection[st.id]).length;
            const complete = owned === STICKERS_PER_ISLAND;
            // 6 across when the card is wide enough, otherwise 3 + 3
            const inner = sectionWidth - s(14) * 2 - 6;
            const perRow = inner >= 6 * s(56) + 5 * 10 ? 6 : 3;
            const gapX = perRow === 3 ? s(22) : 10;
            const slotSize = Math.floor(Math.min(s(72), (inner - (perRow - 1) * gapX) / perRow));
            return (
              <View
                key={island.id}
                style={[
                  styles.section,
                  { width: sectionWidth, borderColor: island.accentColor, padding: s(14), borderRadius: s(22) },
                  complete && styles.sectionComplete,
                ]}
              >
                <View style={styles.sectionHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6), flexShrink: 1 }}>
                    <Art emoji={island.emoji} size={s(26)} />
                    <Text style={[styles.sectionTitle, { fontSize: s(17), flexShrink: 1 }]}>{island.islandName}</Text>
                  </View>
                  <Text style={[styles.sectionCount, { fontSize: s(14) }]}>
                    {complete ? '🏆 ' : ''}
                    {owned}/{STICKERS_PER_ISLAND}
                  </Text>
                </View>
                <View style={[styles.slots, { columnGap: gapX }]}>
                  {set.map((sticker) => (
                    <StickerSlot key={sticker.id} sticker={sticker} count={collection[sticker.id] ?? 0} size={slotSize} />
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function StickerSlot({ sticker, count, size }: { sticker: Sticker; count: number; size: number }) {
  const bounce = useRef(new Animated.Value(1)).current;
  const owned = count > 0;

  const onPress = () => {
    if (!owned) {
      void say(sticker.shiny ? 'A rare shiny sticker is hiding here!' : 'Keep exploring to find this one!', 'gentle');
      return;
    }
    Animated.sequence([
      Animated.spring(bounce, { toValue: 1.2, friction: 3, useNativeDriver: true }),
      Animated.spring(bounce, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    void say(sticker.name, 'praise');
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={owned ? `${sticker.name} sticker${count > 1 ? `, you have ${count}` : ''}` : 'Mystery sticker'}
    >
      <Animated.View
        style={[
          slotStyles.slot,
          { width: size, height: size, borderRadius: size / 2, transform: [{ scale: bounce }] },
          owned ? slotStyles.owned : slotStyles.missing,
          owned && sticker.shiny && slotStyles.shiny,
        ]}
      >
        {owned ? (
          <Art emoji={sticker.emoji} size={size * 0.66} />
        ) : (
          <Text style={{ fontSize: size * 0.36, opacity: 0.5 }}>{sticker.shiny ? '✨' : '?'}</Text>
        )}
        {count > 1 && (
          <View style={slotStyles.countBadge}>
            <Text style={slotStyles.countText}>×{count}</Text>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF9E6' },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  backButton: { backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontWeight: '900', color: '#1a1a1a' },
  subtitle: { color: '#666', marginTop: 2, fontWeight: '600' },
  totalBarTrack: {
    alignSelf: 'center',
    backgroundColor: '#FDE68A',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 16,
  },
  totalBarFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 999 },
  sections: { flexDirection: 'row', flexWrap: 'wrap' },
  section: { backgroundColor: '#FFFFFF', borderWidth: 3 },
  sectionComplete: { backgroundColor: '#FFFBEB' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontWeight: '900', color: '#1a1a1a' },
  sectionCount: { fontWeight: '800', color: '#92400E' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12 },
});

const slotStyles = StyleSheet.create({
  slot: { alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  owned: { backgroundColor: '#FFFFFF', borderColor: '#E5E7EB' },
  missing: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB', borderStyle: 'dashed' },
  shiny: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
  countBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#3B82F6',
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  countText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
});
