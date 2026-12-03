import 'react-native-gesture-handler';
import 'react-native-reanimated';
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider as JotaiProvider } from 'jotai';
import { StyleSheet } from 'react-native';
import { isVoiceEnabled } from '../src/lib/storage';

/**
 * Root layout with expo-router stack navigator
 */
export default function RootLayout() {
  // Load the parent's Voice setting before any screen speaks
  useEffect(() => {
    void isVoiceEnabled();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <JotaiProvider>
        <Stack
          screenOptions={{
            headerShown: false,
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Solimo' }} />
          <Stack.Screen name="onboarding" options={{ title: 'Welcome', gestureEnabled: false }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="playground" options={{ title: 'Free Play' }} />
          <Stack.Screen name="stickers" options={{ title: 'Sticker Book' }} />
        </Stack>
      </JotaiProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
