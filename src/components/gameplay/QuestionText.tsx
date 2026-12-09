import React from 'react';
import { StyleSheet, TextProps } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';

/**
 * Game question text that grows with the screen. Takes the game's own
 * style and scales its fontSize / lineHeight with the layout scale.
 */
export function QuestionText({ style, ...rest }: TextProps) {
  const { scale } = useLayout();
  const flat = StyleSheet.flatten(style) ?? {};
  const scaled = {
    ...(flat.fontSize ? { fontSize: Math.round(flat.fontSize * scale) } : null),
    ...(flat.lineHeight ? { lineHeight: Math.round(flat.lineHeight * scale) } : null),
  };
  return <Text {...rest} style={[flat, scaled]} />;
}
