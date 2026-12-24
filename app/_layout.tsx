import 'react-native-gesture-handler';
import 'react-native-reanimated';
import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider as JotaiProvider } from 'jotai';
import { StyleSheet } from 'react-native';
import { isVoiceEnabled } from '../src/lib/storage';
import { initVoice } from '../src/lib/speech';
import { loadVoiceLines } from '../src/lib/voiceLines';

// Keep the splash up until the app font is ready (no flash of the system font)
void SplashScreen.preventAutoHideAsync().catch(() => {});

/** Never keep a child staring at the splash: show the app after this even if the font is slow */
const FONT_TIMEOUT_MS = 2500;

/**
 * Root layout with expo-router stack navigator
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const [timedOut, setTimedOut] = useState(false);
  const ready = fontsLoaded || !!fontError || timedOut;

  // Load the parent's Voice setting before any screen speaks
  useEffect(() => {
    void isVoiceEnabled();
    void initVoice();
    void loadVoiceLines();
    const t = setTimeout(() => setTimedOut(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // Falls back to the system font if the font failed or timed out
  if (!ready) return null;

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
          {/* No edge swipe back from a game or the easel: a finger painting or
              dragging near the left edge must not leave by accident */}
          <Stack.Screen name="activity" options={{ title: 'Activity', animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="playground" options={{ title: 'Free Play' }} />
          <Stack.Screen name="stickers" options={{ title: 'Sticker Book' }} />
          <Stack.Screen name="studio" options={{ title: 'Coloring Studio', gestureEnabled: false }} />
          <Stack.Screen name="shop" options={{ title: 'Explorer Shop' }} />
          <Stack.Screen name="voice" options={{ title: "Kaiten's voice" }} />
          <Stack.Screen name="map" options={{ title: 'Island map' }} />
          <Stack.Screen name="palm" options={{ title: 'Palm Island', animation: 'fade' }} />
          <Stack.Screen name="space" options={{ title: 'Space', animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="dinos" options={{ title: 'Dinosaur Valley', animation: 'fade' }} />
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
