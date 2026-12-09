import React, { useCallback, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { ExplorerMap } from '@/components/world/ExplorerMap';
import { useLayout } from '@/lib/layout';
import { getTodaysActivityId } from '@/lib/schedule';
import { getIslandFlags, isCompletedToday } from '@/lib/storage';
import { getStickerCollection } from '@/lib/stickers';
import { allIslandVisits } from '@/lib/islandGrowth';
import { getTickets } from '@/lib/tickets';
import { say, stopSpeaking } from '@/lib/speech';
import type { ActivityId } from '@/types';

/**
 * The island map: free play on any island, and where the islands grow and the
 * shop's prizes live. Today's adventure itself is the trail on the home screen.
 */
export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const { s } = layout;
  const [flags, setFlags] = useState<ActivityId[]>([]);
  const [completed, setCompleted] = useState(false);
  const [visits, setVisits] = useState<Partial<Record<ActivityId, number>>>({});
  const [prizes, setPrizes] = useState<string[]>([]);
  const [boxH, setBoxH] = useState(0);

  useFocusEffect(
    useCallback(() => {
      void Promise.all([getIslandFlags(), isCompletedToday(), getStickerCollection(), getTickets()]).then(
        ([f, c, stickers, t]) => {
          setFlags(f);
          setCompleted(c);
          setVisits(allIslandVisits(stickers));
          setPrizes(t.owned);
        }
      );
      void say('Pick any island to explore!', 'chat');
      return () => stopSpeaking();
    }, [])
  );

  const open = (id: ActivityId) => {
    stopSpeaking();
    router.push({ pathname: '/activity', params: { activityId: id } });
  };

  const sidePad = Math.max(layout.gutter, insets.left, insets.right);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={[styles.header, { paddingLeft: sidePad, paddingRight: sidePad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.back, { width: s(48), height: s(48), borderRadius: s(16) }]}
          accessibilityRole="button"
          accessibilityLabel="Back to the trail"
        >
          <Text style={[styles.backText, { fontSize: s(22) }]}>←</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { fontSize: s(24) }]}>🗺️ Island map</Text>
        <View style={{ width: s(48) }} />
      </View>
      <View
        style={[styles.mapBox, { paddingLeft: sidePad, paddingRight: sidePad, paddingBottom: insets.bottom + 16 }]}
        onLayout={(e) => setBoxH(Math.round(e.nativeEvent.layout.height))}
      >
        {boxH > 0 && (
          <ExplorerMap
            todaysActivityId={getTodaysActivityId()}
            completedToday={completed}
            flaggedIslands={flags}
            onIslandPress={open}
            maxHeight={boxH - insets.bottom - 24}
            visits={visits}
            prizes={prizes}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#BDEBFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  back: {
    backgroundColor: '#4D96FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E40AF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  backText: { color: '#FFFFFF', fontWeight: '900' },
  title: { fontWeight: '900', color: '#1E3A8A' },
  mapBox: { flex: 1, justifyContent: 'center' },
});
