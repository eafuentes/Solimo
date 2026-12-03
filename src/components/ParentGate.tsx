import React, { useEffect, useMemo, useState } from 'react';
import { Modal, View, TouchableOpacity, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useLayout } from '@/lib/layout';

interface ParentGateProps {
  visible: boolean;
  onPass: () => void;
  onCancel: () => void;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

function newChallenge() {
  const a = 3 + Math.floor(Math.random() * 7); // 3–9
  const b = 3 + Math.floor(Math.random() * 7);
  return { a, b, answer: a * b };
}

/**
 * Parental gate (Apple Kids Category guideline 1.3).
 *
 * Asks a multiplication question written in words, answered on a keypad.
 * Pre-readers can't read it and young children can't solve it, so it stops
 * accidental entry into settings without annoying parents.
 */
export function ParentGate({ visible, onPass, onCancel }: ParentGateProps) {
  const { s, contentMaxWidth } = useLayout();
  const [challenge, setChallenge] = useState(newChallenge);
  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    if (visible) {
      setChallenge(newChallenge());
      setEntry('');
      setWrong(false);
    }
  }, [visible]);

  const question = useMemo(
    () => `What is ${WORDS[challenge.a]} times ${WORDS[challenge.b]}?`,
    [challenge]
  );

  const press = (digit: string) => {
    setWrong(false);
    const next = (entry + digit).slice(0, 3);
    setEntry(next);
    if (next.length >= String(challenge.answer).length) {
      if (Number(next) === challenge.answer) {
        onPass();
      } else {
        setWrong(true);
        setEntry('');
        setChallenge(newChallenge());
      }
    }
  };

  const keySize = s(64);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} supportedOrientations={['portrait', 'landscape']}>
      <View style={styles.overlay}>
        <View style={[styles.card, { maxWidth: Math.min(contentMaxWidth, s(380)) }]}>
          <Text style={[styles.title, { fontSize: s(22) }]}>Grown-ups only</Text>
          <Text style={[styles.question, { fontSize: s(18) }]}>{question}</Text>

          <View style={[styles.entryBox, wrong && styles.entryWrong]}>
            <Text style={[styles.entryText, { fontSize: s(28) }]}>{entry || ' '}</Text>
          </View>
          {wrong && <Text style={styles.wrongText}>Not quite — here's a new one.</Text>}

          <View style={[styles.keypad, { width: keySize * 3 + 24 }]}>
            {keys.map((k, i) =>
              k === '' ? (
                <View key={i} style={{ width: keySize, height: keySize }} />
              ) : (
                <TouchableOpacity
                  key={i}
                  style={[styles.key, { width: keySize, height: keySize, borderRadius: keySize / 2 }]}
                  onPress={() => (k === '⌫' ? setEntry(entry.slice(0, -1)) : press(k))}
                  accessibilityRole="button"
                  accessibilityLabel={k === '⌫' ? 'Delete' : k}
                >
                  <Text style={[styles.keyText, { fontSize: s(24) }]}>{k}</Text>
                </TouchableOpacity>
              )
            )}
          </View>

          <TouchableOpacity onPress={onCancel} style={styles.cancel} accessibilityRole="button">
            <Text style={[styles.cancelText, { fontSize: s(16) }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
  },
  title: { fontWeight: '900', color: '#1a1a1a', marginBottom: 8 },
  question: { color: '#444', textAlign: 'center', marginBottom: 16, fontWeight: '600' },
  entryBox: {
    minWidth: 120,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    marginBottom: 8,
  },
  entryWrong: { borderColor: '#F87171' },
  entryText: { fontWeight: '800', color: '#1a1a1a', letterSpacing: 4 },
  wrongText: { color: '#B91C1C', fontSize: 13, marginBottom: 4 },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginTop: 12,
  },
  key: {
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontWeight: '700', color: '#1a1a1a' },
  cancel: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 24 },
  cancelText: { color: '#64748B', fontWeight: '700' },
});
