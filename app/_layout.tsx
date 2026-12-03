import 'react-native-gesture-handler';
import 'react-native-reanimated';
import React from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider as JotaiProvider } from 'jotai';
import { StyleSheet } from 'react-native';

/**
 * Root layout with expo-router stack navigator
 */
export default function RootLayout() {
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
