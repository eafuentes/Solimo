import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Pressable, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { GestureDetector, ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { isSpeaking, say, stopSpeaking } from '@/lib/speech';
import { playCorrectSfx } from '@/lib/sfx';
import { countOwned, getStickerCollection } from '@/lib/stickers';
import { getStudioGallery, saveStudioArt, type StudioGallery } from '@/lib/studio';
import {
  PICTURES,
  RAINBOW_CYCLE,
  STUDIO_CRAYONS,
  studioUnlockAt,
  type Picture,
  type Region,
} from '@/components/games/coloring/pictures';
import { BLANK, Crayon, PictureArt, Sparkle, coloringStyles } from '@/components/games/coloring/parts';
import { useFingerPaint } from '@/components/games/coloring/useFingerPaint';
import { Art } from '@/components/art/StickerArt';

const RAINBOW = 'rainbow';

/**
 * Coloring Studio — free coloring, no questions, no wrong answers.
 *
 * A gallery of pictures (more open up as the child earns stickers on the
 * islands), a big easel with the full crayon box plus a magic rainbow
 * crayon, and the child's work saved per picture so it's waiting next time.
 */
export default function StudioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const [gallery, setGallery] = useState<StudioGallery>({});
  const [stickers, setStickers] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const welcomed = useRef(false);

  useFocusEffect(
    useCallback(() => {
      getStudioGallery().then(setGallery);
      getStickerCollection().then((c) => setStickers(countOwned(c)));
      return () => stopSpeaking();
    }, [])
  );

  useEffect(() => {
    if (welcomed.current) return;
    welcomed.current = true;
    void say('Welcome to the coloring studio! Pick a picture to color.', 'chat');
  }, []);

  const picture = openId ? PICTURES.find((p) => p.id === openId) : undefined;
  if (picture) {
    return (
      <Easel
        key={picture.id}
        picture={picture}
        initialFills={gallery[picture.id]?.fills ?? {}}
        wasDone={!!gallery[picture.id]?.done}
        onChange={(fills, done) => setGallery((g) => ({ ...g, [picture.id]: { fills, done } }))}
        onClose={() => {
          stopSpeaking();
          setOpenId(null);
        }}
      />
    );
  }

  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  const columns = layout.sizeClass === 'wide' ? 4 : layout.sizeClass === 'regular' ? 3 : 2;
  const gap = s(14);
  const gridWidth = Math.min(layout.width - sidePad * 2, 1100);
  const cardWidth = Math.floor((gridWidth - gap * (columns - 1)) / columns);
  const doneCount = PICTURES.filter((p) => gallery[p.id]?.done).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, { paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.roundButton, { width: s(44), height: s(44), borderRadius: s(22) }]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={{ fontSize: s(24), fontWeight: '700' }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { fontSize: s(26) }]}>🖍️ Coloring Studio</Text>
          <Text style={[styles.subtitle, { fontSize: s(14) }]}>
            {doneCount > 0 ? `${doneCount} picture${doneCount === 1 ? '' : 's'} finished! ⭐` : 'Pick a picture to color!'}
          </Text>
        </View>
        <View style={{ width: s(44) }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: sidePad, paddingBottom: insets.bottom + 32, alignItems: 'center' }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.grid, { width: gridWidth, gap }]}>
          {PICTURES.map((p, i) => {
            const need = studioUnlockAt(i) - stickers;
            const locked = need > 0;
            const art = gallery[p.id];
            return (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={locked ? `${p.title}, locked` : p.title}
                onPress={() => {
                  if (locked) {
                    void say(
                      `Win ${need} more sticker${need === 1 ? '' : 's'} on the islands to open this picture!`,
                      'gentle'
                    );
                    return;
                  }
                  stopSpeaking();
                  setOpenId(p.id);
                }}
                style={[styles.card, { width: cardWidth, padding: s(8), borderRadius: s(20) }]}
              >
                <View style={{ opacity: locked ? 0.3 : 1 }}>
                  <PictureArt picture={p} fills={art?.fills ?? {}} width={cardWidth - s(16)} />
                </View>
                {locked ? (
                  <View style={styles.lockOverlay} pointerEvents="none">
                    <Art emoji="🔒" size={s(40)} />
                    <Text style={[styles.lockText, { fontSize: s(12) }]}>
                      {need} more sticker{need === 1 ? '' : 's'}
                    </Text>
                  </View>
                ) : null}
                <Text style={[styles.cardTitle, { fontSize: s(14) }]} numberOfLines={1}>
                  {art?.done ? '⭐ ' : ''}
                  {p.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

// ── The easel ───────────────────────────────────────────────────

function Easel({
  picture,
  initialFills,
  wasDone,
  onChange,
  onClose,
}: {
  picture: Picture;
  initialFills: Record<string, string>;
  wasDone: boolean;
  onChange: (fills: Record<string, string>, done: boolean) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const [fills, setFills] = useState<Record<string, string>>(initialFills);
  const [done, setDone] = useState(wasDone);
  const [crayon, setCrayon] = useState<string>(STUDIO_CRAYONS[0].hex);
  const [history, setHistory] = useState<Array<Record<string, string>>>([]);
  const [sparkleAt, setSparkleAt] = useState<{ x: number; y: number; key: number } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const rainbowStep = useRef(0);
  const praisedFull = useRef(false);

  useEffect(() => {
    void say(`Let's color ${picture.title}! Pick a crayon, then paint with your finger!`, 'chat');
  }, [picture.title]);

  // Save as they go (lightly debounced), so nothing is ever lost
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    const t = setTimeout(() => {
      void saveStudioArt(picture.id, { fills, done });
      onChangeRef.current(fills, done);
    }, 300);
    return () => clearTimeout(t);
  }, [fills, done, picture.id]);

  const colored = picture.regions.filter((r) => fills[r.id] && fills[r.id] !== BLANK).length;
  const allColored = colored === picture.regions.length;

  useEffect(() => {
    if (allColored && !praisedFull.current && !done) {
      praisedFull.current = true;
      void say("Wow, you colored every part! Tap I'm done to show it off!", 'praise', { interrupt: false });
    }
  }, [allColored, done]);

  /** A part is painted enough: it fills in (and can be undone) */
  const fillRegion = useCallback(
    (r: Region, color: string) => {
      if (fills[r.id] === color) return;
      setHistory((h) => [...h.slice(-29), fills]);
      setFills((f) => ({ ...f, [r.id]: color }));
      setSparkleAt({ x: r.c[0], y: r.c[1], key: Date.now() });
      setConfirmClear(false);
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [fills]
  );

  const undo = () => {
    if (history.length === 0) {
      clearStrokes();
      return;
    }
    clearStrokes();
    setFills(history[history.length - 1]);
    setHistory(history.slice(0, -1));
  };

  const clearAll = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      void say('Tap again to start over.', 'gentle');
      return;
    }
    setConfirmClear(false);
    setHistory((h) => [...h.slice(-29), fills]);
    setFills({});
    clearStrokes();
    praisedFull.current = false;
  };

  const finish = () => {
    if (colored === 0) {
      void say('Color something first! Pick a crayon and paint the picture.', 'gentle');
      return;
    }
    setDone(true);
    setShowDone(true);
    void playCorrectSfx();
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void say('What a beautiful picture! Show it to a grown-up!', 'praise');
  };

  const pick = (hex: string, name: string) => {
    setCrayon(hex);
    if (!isSpeaking()) void say(name, 'count');
  };

  // Layout: easel beside the crayon box on wide landscape screens
  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  const side = layout.isLandscape && layout.width >= 700;
  const headerH = s(60);
  const toolbarH = s(66);
  const availH = layout.height - insets.top - insets.bottom - headerH - toolbarH - 16;
  const crayonSize = s(side ? 34 : layout.sizeClass === 'compact' ? 30 : 36);
  const boxW = side ? Math.min(s(300), layout.width * 0.32) : layout.width - sidePad * 2;
  const perRow = Math.max(4, Math.floor((boxW - s(16)) / (crayonSize + s(10))));
  const rows = Math.ceil((STUDIO_CRAYONS.length + 1) / perRow);
  const boxH = rows * (crayonSize * 2.1 + s(26)) + s(24);
  const canvasW = Math.round(
    side
      ? Math.min(layout.width - sidePad * 2 - boxW - s(20), availH * 1.25, 900)
      : Math.min(layout.width - sidePad * 2 - 12, (availH - boxH) * 1.25, 760)
  );
  const sx = canvasW / 300;

  const { gesture, strokes, clearStrokes } = useFingerPaint({
    picture,
    canvasW,
    // The magic crayon paints each part the next color of the rainbow
    begin: () => (crayon === RAINBOW ? RAINBOW_CYCLE[rainbowStep.current++ % RAINBOW_CYCLE.length] : crayon),
    complete: fillRegion,
  });


  const crayonBox = (
    <View
      style={[
        coloringStyles.crayonBox,
        { gap: s(10), padding: s(10), borderRadius: s(18), width: boxW, marginTop: side ? 0 : s(10) },
      ]}
    >
      {STUDIO_CRAYONS.map((c) => (
        <Crayon
          key={c.name}
          fill={c.hex}
          label={c.name}
          selected={crayon === c.hex}
          size={crayonSize}
          onPress={() => pick(c.hex, c.name)}
        />
      ))}
      <Crayon
        fill="#FFFFFF"
        label="magic"
        rainbow
        selected={crayon === RAINBOW}
        size={crayonSize}
        onPress={() => pick(RAINBOW, 'Magic rainbow crayon!')}
      />
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={[styles.header, { height: headerH, paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={onClose}
          style={[styles.roundButton, { width: s(44), height: s(44), borderRadius: s(22) }]}
          accessibilityRole="button"
          accessibilityLabel="Back to my pictures"
        >
          <Text style={{ fontSize: s(24), fontWeight: '700' }}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { fontSize: s(22) }]} numberOfLines={1}>
            {picture.title}
          </Text>
        </View>
        <View style={{ width: s(44) }} />
      </View>

      {/* A gesture-handler scroll view: painting on the picture wins over scrolling */}
      <GestureScrollView
        contentContainerStyle={{ paddingHorizontal: sidePad, paddingBottom: s(16), alignItems: 'center' }}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={{ flexDirection: side ? 'row' : 'column', alignItems: side ? 'flex-start' : 'center', gap: s(20) }}>
          <View style={{ alignItems: 'center' }}>
            <View style={[coloringStyles.paper, { padding: 6, borderRadius: s(20) }]}>
              <GestureDetector gesture={gesture}>
                <View collapsable={false}>
                  <PictureArt picture={picture} fills={fills} width={canvasW} strokes={strokes} />
                </View>
              </GestureDetector>
              {sparkleAt && (
                <Sparkle key={sparkleAt.key} x={6 + sparkleAt.x * sx} y={6 + sparkleAt.y * sx} size={s(30)} />
              )}
            </View>

            <View style={[styles.toolbar, { gap: s(10), marginTop: s(12) }]}>
              <ToolButton label="↩️ Undo" onPress={undo} disabled={history.length === 0 && strokes.length === 0} s={s} />
              <ToolButton label={confirmClear ? '🧽 Sure?' : '🧽 Clear'} onPress={clearAll} s={s} />
              <ToolButton label="✅ I'm done!" onPress={finish} primary s={s} />
            </View>
          </View>
          {crayonBox}
        </View>
      </GestureScrollView>

      {showDone && (
        <DoneOverlay picture={picture} fills={fills} onKeepColoring={() => setShowDone(false)} onGallery={onClose} />
      )}
    </View>
  );
}

function ToolButton({
  label,
  onPress,
  disabled,
  primary,
  s,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  s: (n: number) => number;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      style={[
        styles.tool,
        primary && styles.toolPrimary,
        { paddingVertical: s(10), paddingHorizontal: s(14), borderRadius: s(22), opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <Text style={[styles.toolText, primary && styles.toolTextPrimary, { fontSize: s(16) }]}>{label}</Text>
    </TouchableOpacity>
  );
}

/** "Show a grown-up!": the finished picture, big, with a little party */
function DoneOverlay({
  picture,
  fills,
  onKeepColoring,
  onGallery,
}: {
  picture: Picture;
  fills: Record<string, string>;
  onKeepColoring: () => void;
  onGallery: () => void;
}) {
  const layout = useLayout();
  const { s } = layout;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
  }, [pop]);
  const w = Math.min(layout.width * 0.82, (layout.height - s(260)) * 1.25, 620);
  const confetti = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        emoji: ['🎉', '✨', '🌟', '🎨'][i % 4],
        left: `${(i * 37) % 95}%` as const,
        top: `${(i * 53) % 85}%` as const,
        delay: i * 70,
      })),
    []
  );

  return (
    <View style={styles.overlay}>
      {confetti.map((c, i) => (
        <Confetti key={i} {...c} size={s(26)} />
      ))}
      <Animated.View style={{ alignItems: 'center', transform: [{ scale: pop }] }}>
        <Text style={[styles.doneTitle, { fontSize: s(34) }]}>🌟 Beautiful! 🌟</Text>
        <View style={[coloringStyles.paper, styles.frame, { padding: s(10), borderRadius: s(22), marginVertical: s(14) }]}>
          <PictureArt picture={picture} fills={fills} width={w} />
        </View>
        <Text style={[styles.doneSub, { fontSize: s(17) }]}>Show it to a grown-up! 👀</Text>
        <View style={[styles.toolbar, { gap: s(12), marginTop: s(16) }]}>
          <ToolButton label="🖍️ Keep coloring" onPress={onKeepColoring} s={s} />
          <ToolButton label="🖼️ My pictures" onPress={onGallery} primary s={s} />
        </View>
      </Animated.View>
    </View>
  );
}

function Confetti({
  emoji,
  left,
  top,
  delay,
  size,
}: {
  emoji: string;
  left: `${number}%`;
  top: `${number}%`;
  delay: number;
  size: number;
}) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(t, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [t, delay]);
  return (
    <Animated.Text
      pointerEvents="none"
      style={{ position: 'absolute', left, top, fontSize: size, opacity: t, transform: [{ scale: t }] }}
    >
      {emoji}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF1F7' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  roundButton: { backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center', alignItems: 'center' },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontWeight: '900', color: '#1a1a1a' },
  subtitle: { color: '#64748B', fontWeight: '700', marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  card: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    borderBottomWidth: 4,
    borderBottomColor: '#F9A8D4',
  },
  cardTitle: { marginTop: 6, fontWeight: '800', color: '#1E293B' },
  lockOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  lockText: { fontWeight: '900', color: '#7C3AED', marginTop: 2 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  tool: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#FBCFE8' },
  toolPrimary: { backgroundColor: '#22C55E', borderColor: '#16A34A' },
  toolText: { fontWeight: '900', color: '#1E293B' },
  toolTextPrimary: { color: '#FFFFFF' },
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(255, 241, 247, 0.97)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  frame: { borderWidth: 6, borderColor: '#F59E0B' },
  doneTitle: { fontWeight: '900', color: '#BE185D', textAlign: 'center' },
  doneSub: { fontWeight: '800', color: '#334155', textAlign: 'center' },
});
