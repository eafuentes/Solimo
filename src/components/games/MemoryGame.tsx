import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';
import { GameScrollContainer } from '../GameScrollContainer';
import { QuestionText } from '@/components/gameplay/QuestionText';
import { AgeBand } from '../../types';
import { VoiceButton } from '../VoiceButton';
import { shuffleArray } from '../../lib/gameUtils';
import { useGameFeedback } from '../../hooks/useGameFeedback';
import { memoryPairCount, memoryPeekMs } from '../../lib/difficulty';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

interface MemoryGameProps {
  ageBand: AgeBand;
  difficulty: 1 | 2 | 3;
  sessionRound?: number;
  onCorrect: () => void;
  onWrong: () => void;
}

interface MemoryCard {
  id: string;
  emoji: string;
  pairId: string;
  flipped: boolean;
  matched: boolean;
}

/**
 * Get themed emoji sets by age band for varied replay experience.
 * Each set has pairs to match — younger kids get fewer pairs.
 */
function getEmojiSets(ageBand: AgeBand): string[][] {
  const sets: Record<AgeBand, string[][]> = {
    '3-4': [
      ['🐶', '🐱', '🐰'],
      ['🍎', '🍌', '🍊'],
      ['⭐', '❤️', '🌈'],
      ['🚗', '✈️', '🚂'],
      ['🌸', '🌻', '🌷'],
      ['🎈', '🎁', '🎉'],
      ['🐸', '🐢', '🐛'],
      ['🍕', '🍩', '🧁'],
    ],
    '5-6': [
      ['🐶', '🐱', '🐰', '🐻'],
      ['🍎', '🍌', '🍊', '🍇'],
      ['⭐', '❤️', '🌈', '🌙'],
      ['🦁', '🐸', '🦋', '🐝'],
      ['🚗', '🚌', '✈️', '🚂'],
      ['🌸', '🌻', '🌷', '🌹'],
      ['🎈', '🎁', '🎉', '🎶'],
      ['🍕', '🍩', '🧁', '🍦'],
    ],
    '7-8': [
      ['🐶', '🐱', '🐰', '🐻', '🦊'],
      ['🍎', '🍌', '🍊', '🍇', '🍓'],
      ['⭐', '❤️', '🌈', '🌙', '☀️'],
      ['🦁', '🐸', '🦋', '🐝', '🐢'],
      ['🚗', '🚌', '✈️', '🚂', '🚀'],
      ['🌸', '🌻', '🌷', '🌹', '🌺'],
      ['🎸', '🎹', '🥁', '🎺', '🎻'],
      ['⚽', '🏀', '🎾', '🏐', '⚾'],
    ],
    '9-10': [
      ['🧬', '🔬', '🧪', '🌡️', '⚗️', '🦠'],
      ['🌍', '🪐', '🌙', '☄️', '⭐', '🚀'],
      ['➕', '➖', '✖️', '➗', '🟰', '📐'],
      ['🏛️', '🗽', '🏰', '⛩️', '🕌', '🗿'],
      ['🦴', '🧠', '🫀', '🫁', '👁️', '🦷'],
      ['🎭', '🎨', '📖', '🎵', '🎬', '📸'],
      ['⚡', '💧', '🔥', '🌪️', '❄️', '☀️'],
      ['🐙', '🦑', '🐚', '🐠', '🦈', '🐋'],
    ],
  };
  return sets[ageBand];
}

/**
 * Memory Game — classic card matching for working memory development
 *
 * Age 3-4: 3 pairs (6 cards) — builds basic recall
 * Age 5-6: 4 pairs (8 cards) — strengthens working memory
 * Age 7-8: 5 pairs (10 cards) — challenges attention & memory
 *
 * Pedagogical approach:
 * - Card matching exercises visual working memory (a key cognitive skill)
 * - Theme rotation (animals, fruits, etc.) keeps engagement high
 * - "Find the matching pair!" is universally understood
 * - Celebrates each match with speech + animation
 * - No time pressure — kids learn at their own pace
 *
 * Smarter play:
 * - Board size follows the level (one pair fewer or more than the age's base)
 * - Lower levels start with a short peek at every card
 * - A non-match only counts as a mistake when the child had already seen
 *   the partner card. Flipping unknown cards is exploring, not failing.
 */
export const MemoryGame: React.FC<MemoryGameProps> = ({
  ageBand,
  difficulty,
  sessionRound = 1,
  onCorrect,
  onWrong,
}) => {
  const { speakQuestion, handleGenericCorrect, handleGenericWrong } = useGameFeedback();
  // The level is fixed for a whole board (read when the board is dealt)
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const [peeking, setPeeking] = useState(false);
  const [peekMs, setPeekMs] = useState(0);
  /** Cards the child has seen face-up at least once */
  const seenRef = useRef<Set<string>>(new Set());
  const { scale } = useLayout();

  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const flipAnims = useRef<Record<string, Animated.Value>>({});
  const cardsRef = useRef<MemoryCard[]>([]);
  const flippedIdsRef = useRef<string[]>([]);
  const lockedRef = useRef(false);
  const firstPartnerSeenRef = useRef(false);

  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  useEffect(() => {
    flippedIdsRef.current = flippedIds;
  }, [flippedIds]);

  useEffect(() => {
    lockedRef.current = locked;
  }, [locked]);

  // Initialize cards with a random emoji theme
  useEffect(() => {
    const sets = getEmojiSets(ageBand);
    const setIndex = (Math.max(sessionRound, 1) - 1) % sets.length;
    const level = difficultyRef.current;
    const pairCount = memoryPairCount(ageBand, level);
    // Base theme first; borrow from the next theme when the board is bigger
    const pool = [...sets[setIndex], ...sets[(setIndex + 1) % sets.length]].filter(
      (e, i, all) => all.indexOf(e) === i
    );
    const emojis = pool.slice(0, pairCount);
    const pairs: MemoryCard[] = [];

    emojis.forEach((emoji, idx) => {
      pairs.push(
        { id: `a${idx}`, emoji, pairId: `p${idx}`, flipped: false, matched: false },
        { id: `b${idx}`, emoji, pairId: `p${idx}`, flipped: false, matched: false }
      );
    });

    const shuffled = shuffleArray(pairs);
    setCards(shuffled);
    cardsRef.current = shuffled;
    setFlippedIds([]);
    flippedIdsRef.current = [];
    setLocked(false);
    lockedRef.current = false;

    // Initialize flip animations
    const anims: Record<string, Animated.Value> = {};
    shuffled.forEach((card) => {
      anims[card.id] = new Animated.Value(0);
    });
    flipAnims.current = anims;
    seenRef.current = new Set();

    // Peek: show every card for a moment, then hide them
    const peek = memoryPeekMs(ageBand, level);
    setPeekMs(peek);
    if (peek <= 0) {
      setPeeking(false);
      return;
    }
    setPeeking(true);
    lockedRef.current = true;
    setLocked(true);
    shuffled.forEach((card) => anims[card.id].setValue(1));
    const timer = setTimeout(() => {
      shuffled.forEach((card) =>
        Animated.spring(anims[card.id], { toValue: 0, friction: 8, tension: 100, useNativeDriver: true }).start()
      );
      setPeeking(false);
      lockedRef.current = false;
      setLocked(false);
    }, peek);
    return () => clearTimeout(timer);
  }, [ageBand, sessionRound]);

  // Speak the instruction on mount
  useEffect(() => {
    return speakQuestion(
      peekMs > 0 ? 'Look carefully! Remember where they are.' : 'Find the matching pairs!'
    );
  }, [speakQuestion, peekMs]);

  const flipCard = useCallback((id: string, toFlipped: boolean) => {
    const anim = flipAnims.current[id];
    if (!anim) return;
    Animated.spring(anim, {
      toValue: toFlipped ? 1 : 0,
      friction: 8,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleCardPress = useCallback(
    async (cardId: string) => {
      const currentCards = cardsRef.current;
      const card = currentCards.find((c) => c.id === cardId);
      if (!card) return;
      if (lockedRef.current || card.flipped || card.matched) return;

      const currentFlipped = flippedIdsRef.current;
      if (currentFlipped.includes(card.id)) return;

      // Was this card's partner already seen before this turn? (for fair mistakes)
      const partnerSeenBefore = currentCards.some(
        (c) => c.pairId === card.pairId && c.id !== card.id && seenRef.current.has(c.id)
      );
      // Flip this card
      const newFlipped = [...currentFlipped, card.id];
      setFlippedIds(newFlipped);
      flippedIdsRef.current = newFlipped;
      flipCard(card.id, true);

      setCards((prev) => {
        const next = prev.map((c) => (c.id === card.id ? { ...c, flipped: true } : c));
        cardsRef.current = next;
        return next;
      });

      if (newFlipped.length === 1) firstPartnerSeenRef.current = partnerSeenBefore;
      seenRef.current.add(card.id);

      if (newFlipped.length === 2) {
        lockedRef.current = true;
        setLocked(true);
        const [firstId, secondId] = newFlipped;
        const first = cardsRef.current.find((c) => c.id === firstId);
        const second = cardsRef.current.find((c) => c.id === secondId);
        if (!first || !second) {
          setFlippedIds([]);
          flippedIdsRef.current = [];
          setLocked(false);
          lockedRef.current = false;
          return;
        }

        if (first.pairId === second.pairId) {
          // Match found!
          await handleGenericCorrect(onCorrect);
          setCards((prev) => {
            const next = prev.map((c) =>
              c.pairId === first.pairId ? { ...c, matched: true, flipped: true } : c
            );
            cardsRef.current = next;
            return next;
          });
          setFlippedIds([]);
          flippedIdsRef.current = [];
          setLocked(false);
          lockedRef.current = false;
        } else {
          // No match. It's a mistake only if the child had already seen where
          // the first card's partner was; otherwise they were exploring.
          const slip = firstPartnerSeenRef.current;
          if (slip) {
            await handleGenericWrong(onWrong);
          }
          setTimeout(() => {
            flipCard(firstId, false);
            flipCard(secondId, false);
            setCards((prev) => {
              const next = prev.map((c) =>
                c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c
              );
              cardsRef.current = next;
              return next;
            });
            setFlippedIds([]);
            flippedIdsRef.current = [];
            setLocked(false);
            lockedRef.current = false;
          }, slip ? 600 : 1000);
        }
      }
    },
    [flipCard, handleGenericCorrect, handleGenericWrong, onCorrect, onWrong]
  );

  // Determine grid columns and card size based on card count & age
  const n = cards.length;
  const baseCardSize = n <= 4 ? 96 : n <= 6 ? 84 : n <= 8 ? 76 : n <= 10 ? 68 : 64;
  const cardSize = Math.round(baseCardSize * scale);
  const numColumns = n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : n <= 12 ? 4 : 5;

  return (
    <GameScrollContainer backgroundColor="#E8F5E9">
      <View style={styles.headerSection}>
        <QuestionText style={styles.questionText}>
          {peeking ? '👀 Look carefully…' : '🌲 Treasure Forest — match the chests!'}
        </QuestionText>
        <VoiceButton text="Match the treasure chests!" style={styles.voiceButton} />
      </View>

      <View style={[styles.grid, { maxWidth: numColumns * (cardSize + 12) }]}>
        {cards.map((card) => {
          const anim = flipAnims.current[card.id];
          const frontInterpolate = anim
            ? anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })
            : '0deg';
          const backInterpolate = anim
            ? anim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] })
            : '180deg';

          return (
            <View key={card.id} style={[styles.cardWrapper, { width: cardSize, height: cardSize }]}>
              <TouchableOpacity
                style={[styles.cardTouchable, { width: cardSize, height: cardSize }]}
                onPress={() => handleCardPress(card.id)}
                activeOpacity={0.7}
                disabled={locked || card.flipped || card.matched}
                accessibilityLabel={card.flipped ? card.emoji : 'Hidden card'}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.card,
                    styles.cardBack,
                    { width: cardSize, height: cardSize },
                    { transform: [{ rotateY: frontInterpolate }] },
                  ]}
                >
                  <ChestLid size={cardSize} />
                </Animated.View>

                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.card,
                    styles.cardFront,
                    { width: cardSize, height: cardSize },
                    card.matched && styles.cardMatched,
                    { transform: [{ rotateY: backInterpolate }] },
                  ]}
                >
                  <Text style={[styles.cardEmoji, { fontSize: cardSize * 0.45 }]}>{card.emoji}</Text>
                </Animated.View>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </GameScrollContainer>
  );
};

const styles = StyleSheet.create({
  headerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 28,
    width: '100%',
    justifyContent: 'center',
  },
  questionText: {
    fontSize: 26,
    fontWeight: '900',
    color: '#1a1a1a',
    textAlign: 'center',
    flex: 1,
  },
  voiceButton: { paddingVertical: 12, paddingHorizontal: 12 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  cardWrapper: {
  },
  card: {
    position: 'absolute',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  cardBack: {
    backgroundColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  // The open chest: a cream inside with a gold rim and a chunky wooden edge
  cardFront: {
    backgroundColor: '#FFF8E1',
    borderWidth: 4,
    borderColor: '#F2C14E',
    borderBottomWidth: 9,
    borderBottomColor: '#8A5523',
  },
  cardMatched: {
    borderColor: '#22C55E',
    borderBottomColor: '#15803D',
    backgroundColor: '#ECFDF3',
    opacity: 1,
  },
  cardTouchable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEmoji: {
    fontSize: 34,
  },
});

/** A closed treasure chest: what a hidden card looks like in Treasure Forest */
function ChestLid({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Ellipse cx={50} cy={93} rx={40} ry={5} fill="rgba(0,0,0,0.18)" />
      {/* body */}
      <Rect x={8} y={46} width={84} height={44} rx={7} fill="#B7742F" stroke="#5E3510" strokeWidth={3} />
      <Path d="M14 62 H86 M14 76 H86" stroke="#9A5E24" strokeWidth={2} />
      {/* lid */}
      <Path d="M8 48 V36 Q8 12 50 12 Q92 12 92 36 V48 Z" fill="#C98A4B" stroke="#5E3510" strokeWidth={3} />
      <Path d="M18 30 Q50 18 82 30" stroke="#E0AA6E" strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* rim between lid and body */}
      <Rect x={8} y={44} width={84} height={7} fill="#7A4A1E" stroke="#5E3510" strokeWidth={2} />
      {/* gold straps */}
      <Rect x={20} y={14} width={8} height={76} fill="#F2C14E" stroke="#A16207" strokeWidth={2} />
      <Rect x={72} y={14} width={8} height={76} fill="#F2C14E" stroke="#A16207" strokeWidth={2} />
      {/* latch with a keyhole */}
      <Rect x={40} y={38} width={20} height={22} rx={4} fill="#FFD34D" stroke="#A16207" strokeWidth={2.5} />
      <Circle cx={50} cy={47} r={3} fill="#5E3510" />
      <Path d="M50 48 V54" stroke="#5E3510" strokeWidth={3} strokeLinecap="round" />
      {/* sparkle */}
      <Path d="M84 8 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="#FFFFFF" />
    </Svg>
  );
}

export default MemoryGame;
