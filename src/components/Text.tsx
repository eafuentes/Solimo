import React from 'react';
import { Text as RNText, TextProps, StyleSheet, TextStyle } from 'react-native';

/**
 * App-wide text in Nunito, a rounded font that's friendly and easy for
 * early readers (single-story shapes, open letters, clear numerals).
 *
 * Custom fonts ship one file per weight, so the style's fontWeight picks
 * the matching Nunito file. Use this instead of react-native's Text.
 */
export const FONT_FAMILY: Record<string, string> = {
  normal: 'Nunito_400Regular',
  '100': 'Nunito_400Regular',
  '200': 'Nunito_400Regular',
  '300': 'Nunito_400Regular',
  '400': 'Nunito_400Regular',
  '500': 'Nunito_600SemiBold',
  '600': 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  '700': 'Nunito_700Bold',
  '800': 'Nunito_800ExtraBold',
  '900': 'Nunito_900Black',
};

/** Font style for a weight (for Animated.Text and other non-Text components) */
export function fontFor(weight: TextStyle['fontWeight'] = 'normal'): TextStyle {
  return { fontFamily: FONT_FAMILY[String(weight)] ?? FONT_FAMILY.normal, fontWeight: 'normal' };
}

export function Text({ style, ...rest }: TextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  // Respect an explicit font (e.g. monospace) if a screen sets one
  const font = flat.fontFamily ? null : fontFor(flat.fontWeight);
  return <RNText {...rest} style={font ? [style, font] : style} />;
}
