import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCompetition } from '@/contexts/CompetitionContext';
import { EVENTS } from '@/data/season';
import { colors } from '@/styles/common';
import { useFonts } from 'expo-font';

export default function CompetitionPicker() {
  useFonts({
    InterBold: require('../assets/fonts/Inter_18pt-Bold.ttf'),
  });
  const { regionalCode, switchCompetition } = useCompetition();
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const current = EVENTS.find(event => event.code === regionalCode);

  const close = () => { if (!busy.current) setVisible(false); };
  const select = async (code: string) => {
    if (busy.current) return;
    if (code === regionalCode) { close(); return; }
    busy.current = true;
    setSaving(code);
    setError(null);
    try {
      await switchCompetition(code);
      setVisible(false);
      // Switching from Home remounts the keyed competition layout and its forms.
      // No back-stack action is needed, even when Home is the only route.
    } catch {
      setError('Could not switch competitions. Your current competition is unchanged. Please try again.');
    } finally {
      setSaving(null);
      busy.current = false;
    }
  };

  return <View style={styles.container}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Competition: ${current?.label ?? regionalCode}. Change competition`}
      accessibilityHint="Choose a competition without signing out"
      accessibilityState={{ expanded: visible, disabled: saving !== null }}
      disabled={saving !== null}
      onPress={() => { setError(null); setVisible(!visible); }}
      style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
    >
      <View style={styles.triggerLabel}>
        <Text style={styles.eyebrow}>Competition</Text>
        <Text style={styles.current}>{current?.label ?? regionalCode}</Text>
      </View>
      <Text style={styles.change}>{visible ? '▴' : '▾'}</Text>
    </Pressable>
    {visible && <View style={styles.dropdown}>
      <ScrollView style={styles.options} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {EVENTS.map(event => <Pressable
          key={event.code}
          accessibilityRole="button"
          accessibilityLabel={event.label}
          accessibilityState={{ selected: event.code === regionalCode, disabled: saving !== null, busy: saving === event.code }}
          disabled={saving !== null}
          onPress={() => void select(event.code)}
          style={({ pressed }) => [styles.option, event.code === regionalCode && styles.selected, pressed && styles.pressed]}
        >
          <Text style={styles.optionTitle}>{event.label}</Text>
          {saving === event.code ? <ActivityIndicator color={colors.primary} /> : event.code === regionalCode ? <Text style={styles.change}>Current ✓</Text> : null}
        </Pressable>)}
      </ScrollView>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {saving && <Text accessibilityLiveRegion="polite" style={styles.description}>Switching competition…</Text>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  container: { width: '100%', marginBottom: 24 },
  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
    backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#BDBDBD',
    minHeight: 72,
  },
  triggerLabel: { flex: 1 },
  eyebrow: { color: '#888', fontFamily: 'InterBold', fontSize: 13, marginBottom: 6 },
  current: { color: '#1A2233', fontFamily: 'InterBold', fontSize: 14 },
  change: { color: '#0071BC', fontFamily: 'InterBold', fontSize: 13 },
  pressed: { opacity: 0.7 },
  dropdown: {
    marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: '#BDBDBD',
    padding: 8, backgroundColor: '#fff',
  },
  options: { flexGrow: 0, maxHeight: 280 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 8, padding: 14, minHeight: 48,
  },
  selected: { backgroundColor: '#EAF5FC' },
  optionTitle: { flex: 1, fontFamily: 'InterBold', fontSize: 13, color: '#1A2233' },
  error: { fontFamily: 'InterBold', color: colors.error, fontSize: 13, lineHeight: 20, padding: 8 },
  description: { fontFamily: 'InterBold', color: '#555', fontSize: 13, padding: 8 },
});
