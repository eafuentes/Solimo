import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Icons from '../src/components/icons';
import { ActivityId } from '../src/types';
import { getIslandByActivityId } from '@/lib/islandMeta';
import { useLayout } from '@/lib/layout';

/** Activity definitions with age-appropriate descriptions */
const activities: Array<{
  id: ActivityId;
  name: string;
  icon: React.FC<any>;
  description: string;
  emoji: string;
  color: string;
  bgColor: string;
}> = [
  {
    id: 'colors',
    name: 'Colors',
    icon: Icons.ColorIcon,
    description: 'Learn colors',
    emoji: '🎨',
    color: '#FF6B6B',
    bgColor: '#FFF0F0',
  },
  {
    id: 'shapes',
    name: 'Shapes',
    icon: Icons.ShapeIcon,
    description: 'Find shapes',
    emoji: '▲',
    color: '#4D96FF',
    bgColor: '#EFF6FF',
  },
  {
    id: 'numbers',
    name: 'Numbers',
    icon: Icons.NumberIcon,
    description: 'Count & add',
    emoji: '🔢',
    color: '#FFD93D',
    bgColor: '#FFFBEB',
  },
  {
    id: 'patterns',
    name: 'Patterns',
    icon: Icons.PatternIcon,
    description: 'Spot patterns',
    emoji: '🧩',
    color: '#9B59B6',
    bgColor: '#F5F0FF',
  },
  {
    id: 'memory',
    name: 'Memory',
    icon: Icons.MemoryIcon,
    description: 'Match pairs',
    emoji: '🧠',
    color: '#A8E6CF',
    bgColor: '#F0FFF4',
  },
  {
    id: 'sorting',
    name: 'Sorting',
    icon: Icons.SortingIcon,
    description: 'Sort items',
    emoji: '📦',
    color: '#FF8C42',
    bgColor: '#FFF5EB',
  },
  {
    id: 'logic',
    name: 'Logic',
    icon: Icons.LogicIcon,
    description: 'Solve puzzles',
    emoji: '💡',
    color: '#5FD3B0',
    bgColor: '#EFFFF8',
  },
  {
    id: 'writing',
    name: 'Writing',
    icon: Icons.WritingIcon,
    description: 'Trace & write',
    emoji: '✏️',
    color: '#E84393',
    bgColor: '#FFF0F7',
  },
];

/**
 * Playground — free practice mode
 * All activities available in a grid layout.
 * No daily limits — encourages autonomous exploration.
 */
export default function PlaygroundScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const columns = layout.sizeClass === 'wide' ? 4 : layout.sizeClass === 'regular' ? 3 : 2;
  const gap = s(12);
  const sidePad = Math.max(layout.gutter, insets.left, insets.right);
  const gridWidth = Math.min(layout.width - sidePad * 2, 1100);
  const cardWidth = Math.floor((gridWidth - gap * (columns - 1)) / columns);
  const iconSize = s(40);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      {/* Header with back button */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          activeOpacity={0.6}
          accessibilityLabel="Go back"
        >
          <Text style={[styles.backArrow, { fontSize: s(24) }]}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={[styles.headerTitle, { fontSize: s(26) }]}>🧭 Visit Any Island</Text>
          <Text style={[styles.headerSubtitle, { fontSize: s(14) }]}>Pick an island quest!</Text>
        </View>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: sidePad, paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          onPress={() => router.push('/studio')}
          accessibilityRole="button"
          accessibilityLabel="Coloring studio"
          activeOpacity={0.8}
          style={[styles.studioBanner, { width: gridWidth, padding: s(16), borderRadius: s(24), marginBottom: gap }]}
        >
          <Text style={{ fontSize: s(40) }}>🖍️</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.activityName, { fontSize: s(20), textAlign: 'left', color: '#fff' }]}>Coloring Studio</Text>
            <Text style={{ fontSize: s(13), color: '#FFE4F1', fontWeight: '700' }}>Color any picture, your way!</Text>
          </View>
          <Text style={{ fontSize: s(26), color: '#fff' }}>→</Text>
        </TouchableOpacity>

        <View style={[styles.gridContainer, { width: gridWidth, gap }]}>
          {activities.map((activity) => {
            const IconComponent = activity.icon;
            return (
              <TouchableOpacity
                key={activity.id}
                onPress={() =>
                  router.push({
                    pathname: '/activity',
                    params: { activityId: activity.id },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={getIslandByActivityId(activity.id).islandName}
                style={[
                  styles.activityCard,
                  {
                    width: cardWidth,
                    padding: s(16),
                    borderRadius: s(24),
                    borderBottomColor: activity.color,
                    borderBottomWidth: 4,
                    backgroundColor: activity.bgColor,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.activityEmoji, { fontSize: s(36) }]}>{activity.emoji}</Text>
                <View style={styles.activityIcon}>
                  <IconComponent size={iconSize} />
                </View>
                <Text style={[styles.activityName, { fontSize: s(18) }]}>
                  {getIslandByActivityId(activity.id).islandName}
                </Text>
                <Text style={[styles.activityDescription, { fontSize: s(12) }]}>
                  {getIslandByActivityId(activity.id).questHint}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF9E6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1a1a1a',
  },
  headerTextContainer: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1a1a1a',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  scrollContent: {
    alignItems: 'center',
  },
  studioBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#EC4899',
    borderBottomWidth: 4,
    borderBottomColor: '#BE185D',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  activityCard: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    alignItems: 'center',
  },
  activityEmoji: {
    fontSize: 36,
    marginBottom: 8,
  },
  activityIcon: {
    marginBottom: 8,
  },
  activityName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1a1a1a',
    marginBottom: 4,
    textAlign: 'center',
  },
  activityDescription: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
  },
});
