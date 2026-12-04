import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { say, useVoiceEnabled } from '@/lib/speech';
import { useLayout } from '@/lib/layout';

interface VoiceButtonProps {
  text: string;
  style?: any;
  voiceType?: 'question' | 'label' | 'feedback'; // Different voice styles
}

export const VoiceButton: React.FC<VoiceButtonProps> = ({
  text,
  style,
  voiceType = 'question',
}) => {
  const { s: scaled } = useLayout();
  const voiceEnabled = useVoiceEnabled();

  // Hear it again: same narrator voice as the rest of the game
  const handleSpeak = () => {
    void say(text, voiceType === 'question' ? 'question' : 'chat');
  };

  const styles = voiceButtonStyles;

  // Parent turned voice off: hide the button rather than show one that does nothing.
  if (!voiceEnabled) return null;

  return (
    <TouchableOpacity
      onPress={handleSpeak}
      style={[styles.button, style, { minWidth: scaled(52), minHeight: scaled(52) }]}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Hear it again"
    >
      <Text style={[styles.text, { fontSize: scaled(24) }]}>🔊</Text>
    </TouchableOpacity>
  );
};

const voiceButtonStyles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FF6B6B',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B6B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  text: {
    fontSize: 24,
  },
});

export default VoiceButton;
